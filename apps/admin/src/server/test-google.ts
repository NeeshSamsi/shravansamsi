import { genericOAuth } from "better-auth/plugins"

/**
 * Stands in for Google when AUTH_TEST_MODE is on. The page at /test-google sends back an email address
 * as the code, and everything after that is the same as a real sign-in. See env.ts for when it is allowed.
 */
export const testGoogle = (baseURL: string) =>
  genericOAuth({
    config: [
      {
        providerId: "google",
        clientId: "test",
        authorizationUrl: `${baseURL}/test-google`,
        getToken: async ({ code }) => ({ accessToken: code }),
        getUserInfo: async ({ accessToken = "" }) => ({
          id: accessToken,
          email: accessToken,
          emailVerified: true,
          name: "Asha Example",
        }),
      },
    ],
  })
