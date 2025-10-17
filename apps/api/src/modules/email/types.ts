export type SendEmailParams<T> = {
  to: string;
  subject: string;
  data: T;
};
