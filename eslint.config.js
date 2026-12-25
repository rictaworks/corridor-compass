import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/**", "node_modules/**", ".wrangler/**"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    rules: {
      "no-restricted-globals": ["error", "alert", "confirm", "prompt"],
      "no-restricted-syntax": [
        "error",
        {
          selector: "VariableDeclaration[kind='var']",
          message: "Use const or let. Global mutable state is not allowed.",
        },
      ],
    },
  },
);
