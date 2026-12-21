import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const config = [
  { ignores: [".next/**", ".local/**", "drizzle/**", "next-env.d.ts", "playwright-report/**"] },
  ...coreWebVitals,
  ...typescript,
  prettier,
  {
    // UI and routes go through services; they never talk to the database directly.
    files: ["src/app/**/*.{ts,tsx}", "src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/server/db", "@/server/db/*"],
              message: "Use a service in src/server/services.",
            },
          ],
        },
      ],
    },
  },
];

export default config;
