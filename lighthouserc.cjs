// Lighthouse CI: mobile profile (Lighthouse's default: Moto G-class phone, slow 4G) on one page of each kind.
// Run by .github/workflows/lighthouse.yml on every PR and push to main; a page under budget fails the check.
module.exports = {
  ci: {
    collect: {
      staticDistDir: './dist',
      numberOfRuns: 1,
      url: [
        '/',
        '/courses/',
        '/practice/',
        '/interview-questions/',
        '/python/',
        '/python/names-are-labels/',
        '/sql/inner-join/',
        '/system-design/sql-vs-nosql/',
        '/pytorch/',
        '/interview-questions/python-developer/',
        '/interview-questions/python-developer/explain-args-and-kwargs/',
        '/python/cheat-sheet/',
        '/compare/list-vs-tuple/',
        '/sql/quiz/3/',
        '/paths/machine-learning-engineer/',
        '/interview-questions/mock/',
        '/python/visualize/',
        '/games/',
        '/games/scope-escape/',
        '/games/bias-variance/',
        '/games/git-garden/',
        '/plan/',
        '/interview-prep/data-engineer/',
      ],
      settings: { chromeFlags: '--no-sandbox --headless=new' },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.85 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:seo': ['error', { minScore: 0.95 }],
        'categories:best-practices': ['warn', { minScore: 0.9 }],
        'largest-contentful-paint': ['error', { maxNumericValue: 3000 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'total-blocking-time': ['error', { maxNumericValue: 300 }],
        'resource-summary:script:size': ['error', { maxNumericValue: 300000 }],
      },
    },
    upload: { target: 'filesystem', outputDir: './.lighthouseci/reports' },
  },
};
