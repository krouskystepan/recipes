module.exports = {
  apps: [
    {
      name: "recipes",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3003",
      cwd: "/var/www/apps/recipes",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production",
      },
      env_file: "/var/www/envs/recipes.env",
    },
  ],
};
