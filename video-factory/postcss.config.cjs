// The video factory uses inline styles only (no Tailwind/PostCSS plugins).
// This empty local config stops PostCSS from inheriting the platform's
// root postcss.config.js, which requires tailwindcss/autoprefixer that are
// intentionally not installed in the factory (CI installs factory deps only).
module.exports = {
  plugins: {},
};
