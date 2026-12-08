import { defineConfig } from 'vite';

export default defineConfig({
  base:'./',
  build:{
    target:'es2022',
    rollupOptions:{
      output:{
        manualChunks(id) {
          if (id.includes('/ioop2/curriculum/walkthroughs/')) return 'java-walkthroughs';
          if (id.includes('/ioop2/curriculum/applied/')) return 'java-applied-practice';
          if (/\/ioop2\/curriculum\/week\d\d\.js$/.test(id)) return 'java-lessons';
        },
      },
    },
  },
});
