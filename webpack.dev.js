const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');

module.exports = merge(common, {
  mode: 'development',
  devtool: 'inline-source-map',
  devServer: {
    historyApiFallback: true,
    host: '127.0.0.1',
  },
  ignoreWarnings: [
    // Known issue with Atlaskit
    {
      module: /@atlaskit/,
      message: /Should not import the named export/,
    },
  ],
});
