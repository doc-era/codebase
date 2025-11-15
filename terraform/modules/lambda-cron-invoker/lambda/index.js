const https = require("https");
const {
  SecretsManagerClient,
  GetSecretValueCommand,
} = require("@aws-sdk/client-secrets-manager");

// Cache for secret value (expires after 5 minutes)
let secretCache = null;
let secretCacheTime = null;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes in milliseconds

const client = new SecretsManagerClient({
  region: process.env.AWS_REGION || "us-east-1",
});

/**
 * Get the CRON_SECRET from AWS Secrets Manager with caching
 */
async function getCronSecret() {
  const now = Date.now();

  // Return cached secret if still valid
  if (
    secretCache &&
    secretCacheTime &&
    now - secretCacheTime < CACHE_DURATION
  ) {
    console.log("Using cached secret");
    return secretCache;
  }

  console.log("Fetching secret from Secrets Manager");

  try {
    const command = new GetSecretValueCommand({
      SecretId: process.env.CRON_SECRET_ARN,
    });

    const response = await client.send(command);
    const secret = JSON.parse(response.SecretString);

    // Cache the secret
    secretCache = secret.CRON_SECRET_KEY;
    secretCacheTime = now;

    return secretCache;
  } catch (error) {
    console.error("Error fetching secret:", error);
    throw error;
  }
}

/**
 * Parse URL to extract hostname and base path
 */
function parseUrl(urlString) {
  // Remove protocol if present
  const withoutProtocol = urlString.replace(/^https?:\/\//, "");

  // Split hostname and path
  const [hostname, ...pathParts] = withoutProtocol.split("/");
  const basePath = pathParts.length > 0 ? "/" + pathParts.join("/") : "";

  return { hostname, basePath };
}

/**
 * Make HTTP POST request to the API
 */
function makeHttpRequest(urlString, jobPath, headers, body) {
  return new Promise((resolve, reject) => {
    const { hostname, basePath } = parseUrl(urlString);
    const fullPath = basePath + jobPath;

    const options = {
      hostname: hostname,
      port: 443,
      path: fullPath,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        ...headers,
      },
    };

    console.log(`Making request to: https://${hostname}${fullPath}`);
    console.log(`Headers:`, JSON.stringify(headers, null, 2));

    const req = https.request(options, (res) => {
      let data = "";

      res.on("data", (chunk) => {
        data += chunk;
      });

      res.on("end", () => {
        console.log(`Response status: ${res.statusCode}`);
        console.log(`Response body: ${data}`);

        resolve({
          statusCode: res.statusCode,
          body: data,
          headers: res.headers,
        });
      });
    });

    req.on("error", (error) => {
      console.error(`Request error: ${error.message}`);
      reject(error);
    });

    req.write(body);
    req.end();
  });
}

/**
 * Lambda handler
 */
exports.handler = async (event) => {
  console.log("Event received:", JSON.stringify(event, null, 2));

  try {
    const { jobPath, jobName } = event;

    if (!jobPath || !jobName) {
      throw new Error("Missing required parameters: jobPath and jobName");
    }

    // Get CRON_SECRET from Secrets Manager
    const cronSecret = await getCronSecret();

    if (!cronSecret) {
      throw new Error("CRON_SECRET_KEY not found in secrets");
    }

    // Get API base URL from environment
    const apiBaseUrl = process.env.API_BASE_URL;

    if (!apiBaseUrl) {
      throw new Error("API_BASE_URL environment variable not set");
    }

    // Make HTTP request to the API
    const response = await makeHttpRequest(
      apiBaseUrl,
      jobPath,
      {
        "x-cron-secret": cronSecret,
      },
      JSON.stringify({})
    );

    if (response.statusCode > 300 && response.statusCode < 200) {
      throw new Error(
        `API returned non-200 status: ${response.statusCode}. Body: ${response.body}`
      );
    }

    console.log(`Successfully triggered job: ${jobName}`);

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: `Job ${jobName} triggered successfully`,
        response: response.body,
      }),
    };
  } catch (error) {
    console.error("Error:", error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: error.message,
        stack: error.stack,
      }),
    };
  }
};
