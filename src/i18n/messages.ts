export type Locale = 'zh-CN' | 'en';
export const defaultLocale = 'zh-CN' satisfies Locale;

export const sectionPaths = {
  home: '/',
  blog: '/blog/',
  research: '/research/',
  project: '/project/',
  about: '/about/',
} as const;

export type Section = keyof typeof sectionPaths;

export const messages = {
  siteName: '个人网站',
  navigation: {
    label: '主导航',
    menu: '菜单',
    skip: '跳至正文',
    sections: {
      home: 'Home',
      blog: 'Blog',
      research: 'Research',
      project: 'Project',
      about: 'About',
    } satisfies Record<Section, string>,
  },
  theme: {
    label: '外观主题',
    system: '跟随系统',
    light: '浅色',
    dark: '深色',
  },
  home: {
    title: { main: '技术笔记', accent: '与研究' },
    description: '记录技术学习、科研探索与项目实践。',
    aboutLink: '个人简介',
    researchFocus: '研究方向',
    featuredProjects: '精选项目',
    projectLink: '查看项目',
    recentBlog: '近期博客',
    blogLink: '浏览博客',
    recentResearch: '近期科研',
    researchLink: '浏览科研',
    github: 'GitHub',
    contact: '社交与联系',
  },
  pages: {
    blog: {
      title: '博客',
      description: '技术文章、学习笔记和阶段性思考。',
      empty: '暂无公开文章。',
    },
    research: {
      title: '科研',
      description: '论文阅读、实验记录与研究笔记。',
      empty: '暂无公开科研记录。',
    },
    project: {
      title: '项目',
      description: '开源项目、课程设计与其他作品。',
      empty: '暂无公开项目。',
    },
    about: {
      title: '关于',
      description: '个人资料与联系方式。',
    },
    notFound: {
      title: '找不到此页面',
      description: '请检查网址，或从首页选择要访问的栏目。',
      homeLink: '返回首页',
    },
  },
} as const;
