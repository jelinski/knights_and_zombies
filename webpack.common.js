const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

module.exports = {
  entry: {
    app: './js/app.js',
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    clean: true,
    filename: './js/app.js',
    chunkFilename: './js/[name].js',
  },
  plugins: [
    // Adds the script tag. All paths stay relative, so the game also works in a
    // subfolder such as https://user.github.io/knights_and_zombies/
    new HtmlWebpackPlugin({
      template: './index.html',
    }),
  ],
};
