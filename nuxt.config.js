export default defineNuxtConfig({
  // Client-side only, like Merchant Portal: server-side rendering fails to build with the current Nuxt/Vite setup.
  ssr: false,
  modules: ["@nuxt/eslint"],

  css: ["~/assets/css/index.less"],

  app: {
    head: {
      htmlAttrs: { lang: "en-GB" },
      title: "Release notes",
      noscript: [
        {
          key: "javascript-required",
          tagPosition: "bodyOpen",
          innerHTML:
            '<p lang="en-GB">Release notes require JavaScript. Enable JavaScript in your browser and reload.</p>'
        }
      ],
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "description", content: "What has been released in Swedbank Pay products, and when." }
      ]
    }
  },

  devtools: { enabled: false },
  compatibilityDate: "2024-11-21"
});
