const { createHash } = require('crypto');
const fs = require('fs');
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

/** Adds a version to the address of a file that webpack only copies, see webpack.config.prod.js. */
const versioned = (file) => {
  const content = fs.readFileSync(path.resolve(__dirname, file));
  return `${file}?v=${createHash('sha256').update(content).digest('hex').slice(0, 8)}`;
};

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
      templateParameters: { versioned },
    }),
  ],
};
