// Share previews (Open Graph) need absolute URLs. The deploy workflow sets SITE_URL from the Pages configuration,
// so a custom domain is picked up without a code change.
const siteUrl = (process.env.SITE_URL || "https://swedbankpay.github.io/release-notes").replace(/\/$/, "");
const description = "What has been released in Swedbank Pay products, and when.";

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
        { name: "description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "Swedbank Pay" },
        { property: "og:title", content: "Release notes" },
        { property: "og:description", content: description },
        { property: "og:url", content: `${siteUrl}/` },
        { property: "og:image", content: `${siteUrl}/og-image.png` },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: "Swedbank Pay release notes" },
        { name: "twitter:card", content: "summary_large_image" }
      ]
    }
  },

  devtools: { enabled: false },
  compatibilityDate: "2024-11-21"
});
