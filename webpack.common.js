const HtmlWebpackPlugin = require('html-webpack-plugin');
const path = require('path');
const webpack = require('webpack');
const FaviconsWebpackPlugin = require('favicons-webpack-plugin')
const MonacoWebpackPlugin = require('monaco-editor-webpack-plugin');
const viewPathRoutingMode = process.env.VIEW_PATH_ROUTING_MODE || 'fragment';

if (!['fragment', 'path'].includes(viewPathRoutingMode)) {
  throw new Error('VIEW_PATH_ROUTING_MODE must be either "fragment" or "path".');
}

module.exports = {
  entry: './src/index.ts',
  target: 'web',
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: 'babel-loader',
        exclude: /node_modules/,
      },
      {
        test: /\.css$/i,
        use: ["style-loader", "css-loader"],
      },
      {
        test: /\.ttf$/,
        type: 'asset/resource',
      },
      {
        test: /\.md$/i,
        type: 'asset/resource'
      },
    ],
  },
  resolve: {
    extensions: [ '.tsx', '.ts', '.js' ],
  },
  output: {
    filename: 'bundle.[chunkhash].js',
    path: path.resolve(__dirname, 'dist'),
  },
  plugins: [
    new HtmlWebpackPlugin({
      title: 'JSON Schema Viewer',
      template: 'index.html',
      publicPath: '/',
      filename: 'index.html'
    }),
    new MonacoWebpackPlugin({ languages: ['json'] }),
    new webpack.DefinePlugin({
      'process': undefined,
      'process.release': null,
      '__VIEW_PATH_ROUTING_MODE__': JSON.stringify(viewPathRoutingMode)
    }),
    new webpack.EnvironmentPlugin({
      ANALYTICS_NEXT_MODERN_CONTEXT: true
    }),
    new FaviconsWebpackPlugin({
      logo: './src/logo.svg',
      publicPath: '/',
      prefix: 'auto/[contenthash]/',
      favicons: {
        icons: {
          android: false,
          appleIcon: false,
          appleStartup: false,
          favicons: ['favicon.ico'],
          windows: false,
          yandex: false,
        },
      },
    })
  ]
};
