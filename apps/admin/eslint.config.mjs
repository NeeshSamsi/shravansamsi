import next from "eslint-config-next/core-web-vitals"
import typescript from "eslint-config-next/typescript"

const config = [
  ...next,
  ...typescript,
  {
    rules: {
      // Pages are full loads on purpose. Next's own cache could bring back an old copy of an invoice on Back.
      "@next/next/no-location-assign-relative-destination": "off",
      "@next/next/no-html-link-for-pages": "off",
      "@typescript-eslint/no-unused-vars": ["warn", { varsIgnorePattern: "^_", argsIgnorePattern: "^_" }],
    },
  },
  // Playwright calls its own function "use".
  { files: ["tests/e2e/**"], rules: { "react-hooks/rules-of-hooks": "off" } },
  { ignores: [".next/**", "next-env.d.ts", "coverage/**", "test-results/**", "playwright-report/**"] },
]

export default config
