import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import CustomerField, {
  CustomerFieldType,
} from '../../../../../database/models/customer-field.model';

@Injectable()
export class CustomerFieldValidationService {
  private readonly logger = new Logger(CustomerFieldValidationService.name);

  constructor(
    @InjectModel(CustomerField)
    private readonly customerFieldModel: typeof CustomerField,
  ) {}

  /**
   * Validate metadata values against field definitions
   */
  async validateMetadata(
    organizationId: string,
    metadata: Record<string, any>,
  ): Promise<void> {
    // Get all active fields for the organization
    const fields = await this.customerFieldModel.findAll({
      where: {
        organizationId,
        isActive: true,
      },
    });

    // Validate each field
    for (const field of fields) {
      const value = metadata[field.key];

      // Check required fields
      if (
        field.isRequired &&
        (value === undefined || value === null || value === '')
      ) {
        throw new BadRequestException(`Campo "${field.name}" é obrigatório`);
      }

      // Skip validation if value is not provided and field is not required
      if (value === undefined || value === null || value === '') {
        continue;
      }

      // Validate by type
      this.validateFieldValue(field, value);
    }
  }

  /**
   * Validate a single field value
   */
  private validateFieldValue(field: CustomerField, value: any): void {
    switch (field.type) {
      case CustomerFieldType.TEXT:
      case CustomerFieldType.TEXTAREA:
        this.validateTextValue(field, value);
        break;
      case CustomerFieldType.NUMBER:
        this.validateNumberValue(field, value);
        break;
      case CustomerFieldType.DATE:
        this.validateDateValue(field, value);
        break;
      case CustomerFieldType.BOOLEAN:
        this.validateBooleanValue(field, value);
        break;
      case CustomerFieldType.SELECT:
        this.validateSelectValue(field, value);
        break;
      default:
        throw new BadRequestException(`Tipo de campo inválido: ${field.type}`);
    }
  }

  /**
   * Validate text field value
   */
  private validateTextValue(field: CustomerField, value: any): void {
    if (typeof value !== 'string') {
      throw new BadRequestException(
        `Campo "${field.name}" deve ser uma string`,
      );
    }

    const rules = field.validationRules || {};
    const minLength = rules.minLength;
    const maxLength = rules.maxLength;
    const pattern = rules.pattern;

    if (minLength !== undefined && value.length < minLength) {
      throw new BadRequestException(
        `Campo "${field.name}" deve ter pelo menos ${minLength} caracteres`,
      );
    }

    if (maxLength !== undefined && value.length > maxLength) {
      throw new BadRequestException(
        `Campo "${field.name}" deve ter no máximo ${maxLength} caracteres`,
      );
    }

    if (pattern) {
      const regex = new RegExp(pattern);
      if (!regex.test(value)) {
        throw new BadRequestException(
          `Campo "${field.name}" não corresponde ao padrão esperado`,
        );
      }
    }
  }

  /**
   * Validate number field value
   */
  private validateNumberValue(field: CustomerField, value: any): void {
    const numValue = typeof value === 'string' ? parseFloat(value) : value;

    if (isNaN(numValue) || typeof numValue !== 'number') {
      throw new BadRequestException(`Campo "${field.name}" deve ser um número`);
    }

    const rules = field.validationRules || {};
    const min = rules.min;
    const max = rules.max;

    if (min !== undefined && numValue < min) {
      throw new BadRequestException(
        `Campo "${field.name}" deve ser pelo menos ${min}`,
      );
    }

    if (max !== undefined && numValue > max) {
      throw new BadRequestException(
        `Campo "${field.name}" deve ser no máximo ${max}`,
      );
    }
  }

  /**
   * Validate date field value
   */
  private validateDateValue(field: CustomerField, value: any): void {
    const dateValue = typeof value === 'string' ? new Date(value) : value;

    if (!(dateValue instanceof Date) || isNaN(dateValue.getTime())) {
      throw new BadRequestException(
        `Campo "${field.name}" deve ser uma data válida`,
      );
    }

    const rules = field.validationRules || {};
    const minDate = rules.minDate ? new Date(rules.minDate) : null;
    const maxDate = rules.maxDate ? new Date(rules.maxDate) : null;

    if (minDate && dateValue < minDate) {
      throw new BadRequestException(
        `Campo "${field.name}" deve ser após ${minDate.toISOString()}`,
      );
    }

    if (maxDate && dateValue > maxDate) {
      throw new BadRequestException(
        `Campo "${field.name}" deve ser antes de ${maxDate.toISOString()}`,
      );
    }
  }

  /**
   * Validate boolean field value
   */
  private validateBooleanValue(field: CustomerField, value: any): void {
    if (typeof value !== 'boolean') {
      throw new BadRequestException(
        `Campo "${field.name}" deve ser um booleano`,
      );
    }
  }

  /**
   * Validate select field value
   */
  private validateSelectValue(field: CustomerField, value: any): void {
    if (!field.options || field.options.length === 0) {
      throw new BadRequestException(
        `Campo "${field.name}" não possui opções configuradas`,
      );
    }

    if (!field.options.includes(value)) {
      throw new BadRequestException(
        `Campo "${field.name}" deve ser uma das opções: ${field.options.join(', ')}`,
      );
    }
  }
}
