import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const frontendDir = path.resolve(__dirname, 'frontend');

export default defineConfig(() => {
  return {
    root: frontendDir,
    publicDir: false as const,
    plugins: [
      {
        name: 'copy-static-barberbook-assets',
        apply: 'build' as const,
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          if (!fs.existsSync(distDir)) {
            return;
          }
          for (const folder of ['assets', 'css', 'js']) {
            const srcFolder = path.join(frontendDir, folder);
            const destFolder = path.join(distDir, folder);
            if (fs.existsSync(srcFolder)) {
              fs.cpSync(srcFolder, destFolder, {recursive: true, force: true});
            }
          }
        },
      },
    ],
    build: {
      outDir: path.resolve(__dirname, 'dist'),
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: path.join(frontendDir, 'index.html'),
          shops: path.join(frontendDir, 'shops.html'),
          booking: path.join(frontendDir, 'booking.html'),
          login: path.join(frontendDir, 'login.html'),
          register: path.join(frontendDir, 'register.html'),
          dashboard: path.join(frontendDir, 'dashboard.html'),
          admin: path.join(frontendDir, 'admin.html'),
        },
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
