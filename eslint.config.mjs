import config from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  {
    ignores: ["mobile/**"],
  },
  ...config,
];

export default eslintConfig;
