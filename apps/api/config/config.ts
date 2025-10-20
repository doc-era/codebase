export const config = {
  env: process.env.NODE_ENV,
  database: {
    dialect: 'postgres',
    host: process.env.DATABASE_HOST,
    port: +process.env.DATABASE_PORT!,
    username: process.env.DATABASE_USERNAME,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    logging: false,
    ...(process.env.NODE_ENV === 'production'
      ? {
          dialectOptions: {
            ssl: {
              require: true,
            },
          },
        }
      : {}),
  },
  jwtPrivateKey: process.env.JWT_PRIVATE_KEY!,
  aws: {
    region: process.env.AWS_REGION,
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    s3BucketName: process.env.AWS_S3_BUCKET_NAME,
    cloudFrontDomain: process.env.AWS_CLOUDFRONT_DOMAIN,
  },
  frontendUrl: process.env.FRONTEND_URL,
  email: {
    fromEmail: process.env.FROM_EMAIL,
  },
};
