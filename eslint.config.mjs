import withNuxt from "./.nuxt/eslint.config.mjs";

export default withNuxt(
  {
    files: ["**/*.vue"],
    rules: {
      "vue/attribute-hyphenation": ["off"],
      "vue/v-on-event-hyphenation": ["off"],
      "vue/html-self-closing": ["off"],
      "vue/html-quotes": ["error", "double"]
    }
  },
  {
    files: ["**/*.js"],
    rules: {
      "no-unused-vars": ["warn"]
    }
  }
);
