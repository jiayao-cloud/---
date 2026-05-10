import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isProduction = mode === 'production'
  const isDevelopment = mode === 'development'

  return {
    // 基础配置
    base: './',
    
    // 插件
    plugins: [
      vue({
        template: {
          compilerOptions: {
            isCustomElement: (tag) => tag.startsWith('ion-')
          }
        }
      })
    ],

    // 路径解析
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
        '@components': resolve(__dirname, 'src/components'),
        '@composables': resolve(__dirname, 'src/composables'),
        '@utils': resolve(__dirname, 'src/utils'),
        '@assets': resolve(__dirname, 'src/assets'),
        '@styles': resolve(__dirname, 'src/styles')
      },
      extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json', '.vue']
    },

    // CSS配置
    css: {
      devSourcemap: isDevelopment,
      // PostCSS配置移到单独文件 postcss.config.js
    },

    // 开发服务器配置
    server: {
      port: 5173,
      host: true,
      open: true,
      cors: true,
      
      // 代理配置 - 连接Python后端
      proxy: {
        '/api': {
          target: 'http://localhost:5000',
          changeOrigin: true,
          configure: (proxy, options) => {
            proxy.on('error', (err, req, res) => {
              console.log('proxy error', err)
            })
            proxy.on('proxyReq', (proxyReq, req, res) => {
              console.log('Sending Request:', req.method, req.url)
            })
            proxy.on('proxyRes', (proxyRes, req, res) => {
              console.log('Received Response:', proxyRes.statusCode, req.url)
            })
          }
        },
        '/ws': {
          target: 'ws://localhost:5000',
          ws: true,
          changeOrigin: true
        }
      },
      
      hmr: {
        overlay: true
      }
    },

    // 构建配置
    build: {
      target: 'es2015',
      outDir: 'dist',
      assetsDir: 'assets',
      sourcemap: isDevelopment,
      
      rollupOptions: {
        output: {
          manualChunks: {
            'vue-vendor': ['vue'],
            'charts': ['echarts'],
            'utils': ['axios', 'html2pdf.js']
          },
          chunkFileNames: 'js/[name]-[hash].js',
          entryFileNames: 'js/[name]-[hash].js',
          assetFileNames: (assetInfo) => {
            const info = assetInfo.name.split('.')
            const ext = info[info.length - 1]
            if (/\.(png|jpe?g|gif|svg|webp|ico)$/i.test(assetInfo.name)) {
              return `img/[name]-[hash][extname]`
            }
            if (/\.(woff2?|eot|ttf|otf)$/i.test(assetInfo.name)) {
              return `fonts/[name]-[hash][extname]`
            }
            if (/\.css$/i.test(assetInfo.name)) {
              return `css/[name]-[hash][extname]`
            }
            return `assets/[name]-[hash][extname]`
          }
        }
      },
      
      minify: isProduction ? 'terser' : false,
      terserOptions: isProduction ? {
        compress: {
          drop_console: true,
          drop_debugger: true,
          pure_funcs: ['console.log', 'console.info']
        }
      } : undefined,
      
      assetsInlineLimit: 8192,
      emptyOutDir: true
    },

    // 依赖优化
    optimizeDeps: {
      include: [
        'vue',
        'echarts',
        'axios',
        'html2pdf.js'
      ]
    },

    // 定义全局常量
    define: {
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version || '1.0.0'),
      __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
      __DEV__: isDevelopment,
      __API_BASE_URL__: JSON.stringify(
        isDevelopment ? '' : 'http://localhost:5000/api'
      )
    },

    envPrefix: 'VITE_',
    logLevel: isDevelopment ? 'info' : 'warn',
    esbuild: {
      drop: isProduction ? ['console', 'debugger'] : []
    }
  }
})