import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import CustomerField, {
  CustomerFieldType,
} from '../../../../../database/models/customer-field.model';
import { AppException } from '../../../../../shared/i18n/app.exception';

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
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.fieldValue.required',
          { name: field.name },
        );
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
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.fieldValue.invalidType',
          { type: field.type },
        );
    }
  }

  /**
   * Validate text field value
   */
  private validateTextValue(field: CustomerField, value: any): void {
    if (typeof value !== 'string') {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.notString',
        { name: field.name },
      );
    }

    const rules = field.validationRules || {};
    const minLength = rules.minLength;
    const maxLength = rules.maxLength;
    const pattern = rules.pattern;

    if (minLength !== undefined && value.length < minLength) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.minLength',
        { name: field.name, min: minLength },
      );
    }

    if (maxLength !== undefined && value.length > maxLength) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.maxLength',
        { name: field.name, max: maxLength },
      );
    }

    if (pattern) {
      const regex = new RegExp(pattern);
      if (!regex.test(value)) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.fieldValue.pattern',
          { name: field.name },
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
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.notNumber',
        { name: field.name },
      );
    }

    const rules = field.validationRules || {};
    const min = rules.min;
    const max = rules.max;

    if (min !== undefined && numValue < min) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.min',
        { name: field.name, min },
      );
    }

    if (max !== undefined && numValue > max) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.max',
        { name: field.name, max },
      );
    }
  }

  /**
   * Validate date field value
   */
  private validateDateValue(field: CustomerField, value: any): void {
    const dateValue = typeof value === 'string' ? new Date(value) : value;

    if (!(dateValue instanceof Date) || isNaN(dateValue.getTime())) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.notDate',
        { name: field.name },
      );
    }

    const rules = field.validationRules || {};
    const minDate = rules.minDate ? new Date(rules.minDate) : null;
    const maxDate = rules.maxDate ? new Date(rules.maxDate) : null;

    if (minDate && dateValue < minDate) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.after',
        { name: field.name, date: minDate.toISOString() },
      );
    }

    if (maxDate && dateValue > maxDate) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.before',
        { name: field.name, date: maxDate.toISOString() },
      );
    }
  }

  /**
   * Validate boolean field value
   */
  private validateBooleanValue(field: CustomerField, value: any): void {
    if (typeof value !== 'boolean') {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.notBoolean',
        { name: field.name },
      );
    }
  }

  /**
   * Validate select field value
   */
  private validateSelectValue(field: CustomerField, value: any): void {
    if (!field.options || field.options.length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.noOptions',
        { name: field.name },
      );
    }

    if (!field.options.includes(value)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldValue.notOption',
        { name: field.name, options: field.options.join(', ') },
      );
    }
  }
}
