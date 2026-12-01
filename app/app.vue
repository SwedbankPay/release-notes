<script setup>
const baseURL = useRuntimeConfig().app.baseURL;

useHead({ link: [{ rel: "icon", type: "image/x-icon", href: `${baseURL}favicon.ico` }] });
</script>

<template>
  <div>
    <a class="skip-link" href="#main">Skip to release notes</a>
    <header class="site-header">
      <NuxtLink to="/" aria-label="Swedbank Pay release notes">
        <img
          src="@swedbankpay/design-guide/src/img/swedbankpay/logo/swedbankpay-logo-h.svg"
          alt="Swedbank Pay"
          class="logotype-horizontal logotype-sm" />
      </NuxtLink>
      <span class="header-label">Release notes</span>
    </header>
    <NuxtPage />
    <footer class="site-footer">
      <a href="https://swedbankpay.com" target="_blank" rel="noopener">swedbankpay.com</a>
      <a href="https://status.swedbankpay.com" target="_blank" rel="noopener">Status</a>
    </footer>
  </div>
</template>
