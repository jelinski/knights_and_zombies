const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');
const CopyPlugin = require('copy-webpack-plugin');

module.exports = merge(common, {
  mode: 'production',
  // GitHub Pages lets browsers keep every file for 10 minutes. The version in the
  // address changes with the content, so a new release is never mixed with old files.
  output: {
    filename: './js/app.js?v=[contenthash:8]',
    chunkFilename: './js/[name].js?v=[contenthash:8]',
  },
  // Phaser alone is about 1.4 MB. It is loaded in the background while the menu is already usable.
  performance: {
    maxAssetSize: 2000000,
    maxEntrypointSize: 300000,
  },
  plugins: [
    new CopyPlugin({
      patterns: [
        { from: 'img', to: 'img' },
        { from: 'css', to: 'css' },
        { from: 'fonts', to: 'fonts' },
        { from: 'js/vendor', to: 'js/vendor' },
        { from: 'icon.svg', to: 'icon.svg' },
        { from: 'favicon.ico', to: 'favicon.ico' },
        { from: 'robots.txt', to: 'robots.txt' },
        { from: 'icon.png', to: 'icon.png' },
        { from: '404.html', to: '404.html' },
        { from: 'site.webmanifest', to: 'site.webmanifest' },
        { from: 'LICENSE', to: 'LICENSE.txt' },
      ],
    }),
  ],
});
