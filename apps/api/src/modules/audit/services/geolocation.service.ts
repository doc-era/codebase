/* eslint-disable no-unreachable -- TODO: Implement actual MaxMind GeoIP2 lookup */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Geolocation data extracted from IP address
 */
export interface GeolocationData {
  country?: string;
  city?: string;
  lat?: number;
  lon?: number;
}

/**
 * Geolocation Service
 *
 * This service provides IP geolocation functionality using MaxMind GeoIP2.
 * For now, it returns a placeholder implementation that can be enhanced with actual MaxMind integration.
 *
 * To use MaxMind GeoIP2:
 * 1. Sign up at https://www.maxmind.com/
 * 2. Download GeoLite2-City database or use Web Service
 * 3. Install @maxmind/geoip2-node package
 * 4. Set MAXMIND_LICENSE_KEY in environment variables
 *
 * Implementation options:
 * - Option A: Download GeoLite2 database and query locally (faster, no API limits)
 * - Option B: Use MaxMind Web Service API (simpler, always up-to-date, has rate limits)
 */
@Injectable()
export class GeolocationService {
  private readonly logger = new Logger(GeolocationService.name);
  private readonly enabled: boolean;

  constructor(private readonly configService: ConfigService) {
    const licenseKey = this.configService.get<string>('MAXMIND_LICENSE_KEY');
    this.enabled = !!licenseKey;

    if (!this.enabled) {
      this.logger.warn(
        'MaxMind license key not configured. Geolocation tracking will be disabled. ' +
          'Set MAXMIND_LICENSE_KEY environment variable to enable.',
      );
    }
  }

  /**
   * Get geolocation data from IP address
   *
   * @param ipAddress - The IP address to geolocate
   * @returns Geolocation data or null if unavailable
   */
  async getGeolocation(
    ipAddress: string | null,
  ): Promise<GeolocationData | null> {
    if (!ipAddress || !this.enabled) {
      return null;
    }

    try {
      // TODO: Implement actual MaxMind GeoIP2 lookup
      // For now, return null. This will be implemented when MaxMind is set up.
      //
      // Example implementation with @maxmind/geoip2-node:
      /*
      const reader = await Reader.open('/path/to/GeoLite2-City.mmdb');
      const response = reader.city(ipAddress);
      
      return {
        country: response.country?.isoCode,
        city: response.city?.names?.en,
        lat: response.location?.latitude,
        lon: response.location?.longitude,
      };
      */

      return null;
    } catch (error) {
      this.logger.error(
        `Failed to get geolocation for IP ${ipAddress}`,
        error.stack,
      );
      return null;
    }
  }

  /**
   * Check if geolocation service is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }
}
