<script setup>
const { categories, products, environments, filter, groupByRelease } = useReleaseNotes();

const query = ref("");
const category = ref("all");
const product = ref("all");
const environment = ref("production");

const filtered = computed(() =>
  filter({ query: query.value, category: category.value, product: product.value, environment: environment.value })
);
const releases = computed(() => groupByRelease(filtered.value));
const countLabel = computed(() => `${filtered.value.length} ${filtered.value.length === 1 ? "update" : "updates"}`);
</script>

<template>
  <main id="main">
    <section class="intro" aria-labelledby="page-title">
      <h1 id="page-title">Release <span class="title-accent">notes</span></h1>
      <p class="intro-copy">
        See what has been released in Swedbank Pay products, and when. Every entry has gone to production.
      </p>
    </section>

    <section class="updates-section" aria-labelledby="updates-title">
      <div class="section-heading">
        <div>
          <p class="eyebrow mb-1">The latest</p>
          <h2 id="updates-title" class="mb-0">What’s new</h2>
        </div>
        <p class="update-count mb-0" aria-live="polite">{{ countLabel }}</p>
      </div>

      <div class="toolbar" role="search">
        <div class="form-group">
          <label for="search" class="sr-only">Search release notes</label>
          <input id="search" v-model="query" class="form-control" type="search" placeholder="Search release notes" />
        </div>
        <div v-if="products.length > 1" class="form-group">
          <label for="product-filter" class="sr-only">Filter by product</label>
          <select id="product-filter" v-model="product" class="form-control">
            <option value="all">All products</option>
            <option v-for="item in products" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
        <div class="form-group">
          <label for="category-filter" class="sr-only">Filter by category</label>
          <select id="category-filter" v-model="category" class="form-control">
            <option value="all">All categories</option>
            <option v-for="item in categories" :key="item" :value="item">{{ item }}</option>
          </select>
        </div>
        <div v-if="environments.length > 1" class="form-group">
          <label for="environment-filter" class="sr-only">Filter by environment</label>
          <select id="environment-filter" v-model="environment" class="form-control">
            <option value="production">Production</option>
            <option value="stage">Stage (in testing)</option>
            <option value="all">All environments</option>
          </select>
        </div>
      </div>

      <p v-if="environment !== 'production'" class="mb-0">
        Releases marked STAGE are being tested and are not yet available to customers.
      </p>

      <article v-for="release in releases" :key="release.key" class="release">
        <header class="release-meta">
          <p class="release-date mb-0">{{ formatReleaseDate(release.date) }}</p>
          <h3>{{ release.product }}</h3>
          <p class="mb-0">Version {{ release.version }}</p>
          <p v-if="release.environment === 'stage'" class="mt-2 mb-0">
            <span class="badge badge-gray-light">STAGE</span>
          </p>
        </header>
        <ul class="release-notes-list">
          <ReleaseNoteCard v-for="note in release.notes" :key="note.id" :note="note" />
        </ul>
      </article>

      <p v-if="releases.length === 0" class="empty-state">
        No release notes match your search. Try another term or category.
      </p>
    </section>
  </main>
</template>
