import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  RekognitionClient,
  CompareFacesCommand,
  CompareFacesCommandInput,
  CompareFacesCommandOutput,
} from '@aws-sdk/client-rekognition';

export interface FaceComparisonResult {
  isMatch: boolean;
  similarityScore: number;
  confidenceScore: number;
  fullResponse: CompareFacesCommandOutput;
}

@Injectable()
export class RekognitionService {
  private readonly logger = new Logger(RekognitionService.name);
  private readonly similarityThreshold: number;
  private readonly confidenceThreshold: number;
  private readonly bucketName: string;
  private readonly useLocalMode: boolean;

  constructor(
    @Inject('REKOGNITION_CLIENT')
    private readonly rekognitionClient: RekognitionClient,
    private readonly configService: ConfigService,
  ) {
    // Get thresholds from env vars with defaults
    this.similarityThreshold = parseFloat(
      this.configService.get<string>('AWS_REKOGNITION_SIMILARITY_THRESHOLD') ||
        '95',
    );
    this.confidenceThreshold = parseFloat(
      this.configService.get<string>('AWS_REKOGNITION_CONFIDENCE_THRESHOLD') ||
        '99',
    );

    this.bucketName =
      this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');

    // Check if we should use local mode (bytes instead of S3)
    this.useLocalMode =
      this.configService.get<string>('NODE_ENV') === 'development' ||
      this.configService.get<string>('AWS_REKOGNITION_USE_BYTES') === 'true';

    this.logger.log(
      `RekognitionService initialized with similarity threshold: ${this.similarityThreshold}%, confidence threshold: ${this.confidenceThreshold}%, useLocalMode: ${this.useLocalMode}`,
    );
  }

  /**
   * Compare two faces using AWS Rekognition (using S3 keys)
   * @param sourceImageS3Key - S3 key for the document photo
   * @param targetImageS3Key - S3 key for the selfie photo
   * @returns Comparison result with match status and scores
   */
  async compareFaces(
    sourceImageS3Key: string,
    targetImageS3Key: string,
  ): Promise<FaceComparisonResult> {
    this.logger.debug(
      `Comparing faces: source=${sourceImageS3Key}, target=${targetImageS3Key}`,
    );

    const input: CompareFacesCommandInput = {
      SourceImage: {
        S3Object: {
          Bucket: this.bucketName,
          Name: sourceImageS3Key,
        },
      },
      TargetImage: {
        S3Object: {
          Bucket: this.bucketName,
          Name: targetImageS3Key,
        },
      },
      SimilarityThreshold: this.similarityThreshold,
    };

    return this.executeComparison(input);
  }

  /**
   * Compare two faces using AWS Rekognition (using image bytes)
   * Useful for local development or when images are not yet in S3
   * @param sourceImageBytes - Buffer of the document photo
   * @param targetImageBytes - Buffer of the selfie photo
   * @returns Comparison result with match status and scores
   */
  async compareFacesWithBytes(
    sourceImageBytes: Buffer,
    targetImageBytes: Buffer,
  ): Promise<FaceComparisonResult> {
    this.logger.debug(
      `Comparing faces using bytes: sourceSize=${sourceImageBytes.length}, targetSize=${targetImageBytes.length}`,
    );

    const input: CompareFacesCommandInput = {
      SourceImage: {
        Bytes: sourceImageBytes,
      },
      TargetImage: {
        Bytes: targetImageBytes,
      },
      SimilarityThreshold: this.similarityThreshold,
    };

    return this.executeComparison(input);
  }

  /**
   * Execute the face comparison with AWS Rekognition
   * @param input - CompareFacesCommandInput with either S3Object or Bytes
   * @returns Comparison result with match status and scores
   */
  private async executeComparison(
    input: CompareFacesCommandInput,
  ): Promise<FaceComparisonResult> {
    try {
      const command = new CompareFacesCommand(input);
      const response: CompareFacesCommandOutput =
        await this.rekognitionClient.send(command);

      this.logger.debug(`Rekognition response: ${JSON.stringify(response)}`);

      // Check if faces were detected and matched
      const faceMatches = response.FaceMatches || [];

      if (faceMatches.length === 0) {
        this.logger.warn('No face matches found');
        return {
          isMatch: false,
          similarityScore: 0,
          confidenceScore: 0,
          fullResponse: response,
        };
      }

      // Get the best match (highest similarity)
      const bestMatch = faceMatches[0];
      const similarity = bestMatch.Similarity || 0;
      const confidence = bestMatch.Face?.Confidence || 0;

      this.logger.debug(
        `Best match: similarity=${similarity}%, confidence=${confidence}%`,
      );

      // Determine if it's a match based on both thresholds
      const isMatch =
        similarity >= this.similarityThreshold &&
        confidence >= this.confidenceThreshold;

      this.logger.log(
        `Face comparison result: isMatch=${isMatch}, similarity=${similarity.toFixed(2)}%, confidence=${confidence.toFixed(2)}%`,
      );

      return {
        isMatch,
        similarityScore: parseFloat(similarity.toFixed(2)),
        confidenceScore: parseFloat(confidence.toFixed(2)),
        fullResponse: response,
      };
    } catch (error) {
      this.logger.error('Error comparing faces with Rekognition', error);
      throw new Error(
        `Failed to compare faces: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  /**
   * Check if the service is configured to use local mode (bytes)
   */
  isLocalMode(): boolean {
    return this.useLocalMode;
  }

  /**
   * Get the configured similarity threshold
   */
  getSimilarityThreshold(): number {
    return this.similarityThreshold;
  }

  /**
   * Get the configured confidence threshold
   */
  getConfidenceThreshold(): number {
    return this.confidenceThreshold;
  }
}
