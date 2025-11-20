import CustomerField, {
  CustomerFieldAttributes,
  CustomerFieldType,
} from '../../src/database/models/customer-field.model';

export const buildCustomerField = ({
  data,
}: {
  data?: Partial<CustomerFieldAttributes>;
} = {}) => {
  return CustomerField.build({
    organizationId: data?.organizationId || '',
    name: 'Test Field',
    key: 'test_field',
    type: CustomerFieldType.TEXT,
    isRequired: false,
    defaultValue: null,
    options: null,
    validationRules: null,
    displayOrder: 0,
    isActive: true,
    createdByMemberId: data?.createdByMemberId || '',
    ...data,
  });
};

export const createCustomerField = async ({
  data,
}: {
  data?: Partial<CustomerFieldAttributes>;
} = {}) => {
  return await buildCustomerField({ data }).save();
};

