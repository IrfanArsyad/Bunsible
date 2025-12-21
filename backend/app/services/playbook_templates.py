"""
Predefined playbook templates for common server setup tasks
"""

from typing import List, Dict

PLAYBOOK_TEMPLATES: List[Dict] = [
    {
        "id": "blank",
        "name": "Blank Playbook",
        "description": "Start with a minimal playbook structure",
        "category": "Basic",
        "icon": "file",
        "variables": [],
        "content": """---
- name: My Playbook
  hosts: all
  become: yes
  tasks:
    - name: Your first task
      debug:
        msg: "Hello from Ansible!"
"""
    },
    {
        "id": "nodejs",
        "name": "Install Node.js",
        "description": "Install Node.js LTS using NodeSource repository",
        "category": "Development",
        "icon": "nodejs",
        "variables": [
            {
                "name": "nodejs_version",
                "label": "Node.js Version",
                "type": "select",
                "default": "20",
                "options": [
                    {"value": "22", "label": "22.x (Current)"},
                    {"value": "20", "label": "20.x LTS (Recommended)"},
                    {"value": "18", "label": "18.x LTS"},
                ],
                "description": "Select Node.js major version to install"
            }
        ],
        "content": """---
- name: Install Node.js
  hosts: all
  become: yes
  vars:
    nodejs_version: "{{nodejs_version}}"

  tasks:
    - name: Install required packages
      apt:
        name:
          - curl
          - gnupg
          - ca-certificates
        state: present
        update_cache: yes

    - name: Add NodeSource GPG key
      apt_key:
        url: https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key
        state: present

    - name: Add NodeSource repository
      apt_repository:
        repo: "deb https://deb.nodesource.com/node_{{ nodejs_version }}.x nodistro main"
        state: present
        filename: nodesource

    - name: Install Node.js
      apt:
        name: nodejs
        state: present
        update_cache: yes

    - name: Verify Node.js installation
      command: node --version
      register: node_version
      changed_when: false

    - name: Verify npm installation
      command: npm --version
      register: npm_version
      changed_when: false

    - name: Display versions
      debug:
        msg: "Node.js {{ node_version.stdout }}, npm {{ npm_version.stdout }}"
"""
    },
    {
        "id": "php",
        "name": "Install PHP",
        "description": "Install PHP 8.x with common extensions",
        "category": "Development",
        "icon": "php",
        "variables": [
            {
                "name": "php_version",
                "label": "PHP Version",
                "type": "select",
                "default": "8.2",
                "options": [
                    {"value": "8.3", "label": "8.3 (Latest)"},
                    {"value": "8.2", "label": "8.2 (Recommended)"},
                    {"value": "8.1", "label": "8.1"},
                    {"value": "8.0", "label": "8.0"},
                    {"value": "7.4", "label": "7.4 (Legacy)"},
                ],
                "description": "Select PHP version to install"
            },
            {
                "name": "install_composer",
                "label": "Install Composer",
                "type": "boolean",
                "default": True,
                "description": "Install Composer package manager"
            }
        ],
        "content": """---
- name: Install PHP
  hosts: all
  become: yes
  vars:
    php_version: "{{php_version}}"
    install_composer: {{install_composer}}
    php_extensions:
      - php{{ php_version }}-cli
      - php{{ php_version }}-fpm
      - php{{ php_version }}-mysql
      - php{{ php_version }}-pgsql
      - php{{ php_version }}-sqlite3
      - php{{ php_version }}-curl
      - php{{ php_version }}-gd
      - php{{ php_version }}-mbstring
      - php{{ php_version }}-xml
      - php{{ php_version }}-zip
      - php{{ php_version }}-bcmath
      - php{{ php_version }}-intl

  tasks:
    - name: Install required packages
      apt:
        name:
          - software-properties-common
          - ca-certificates
          - apt-transport-https
        state: present
        update_cache: yes

    - name: Add Ondrej PHP repository
      apt_repository:
        repo: ppa:ondrej/php
        state: present

    - name: Install PHP and extensions
      apt:
        name: "{{ php_extensions }}"
        state: present
        update_cache: yes

    - name: Install Composer
      when: install_composer
      block:
        - name: Download Composer installer
          get_url:
            url: https://getcomposer.org/installer
            dest: /tmp/composer-setup.php

        - name: Run Composer installer
          command: php /tmp/composer-setup.php --install-dir=/usr/local/bin --filename=composer
          args:
            creates: /usr/local/bin/composer

    - name: Verify PHP installation
      command: php --version
      register: php_version_output
      changed_when: false

    - name: Display PHP version
      debug:
        msg: "{{ php_version_output.stdout_lines[0] }}"
"""
    },
    {
        "id": "nginx",
        "name": "Install Nginx",
        "description": "Install and configure Nginx web server",
        "category": "Web Server",
        "icon": "nginx",
        "variables": [
            {
                "name": "server_name",
                "label": "Server Name",
                "type": "text",
                "default": "_",
                "description": "Domain name or _ for default"
            },
            {
                "name": "web_root",
                "label": "Web Root Path",
                "type": "text",
                "default": "/var/www/html",
                "description": "Document root directory"
            }
        ],
        "content": """---
- name: Install Nginx
  hosts: all
  become: yes
  vars:
    nginx_user: www-data
    server_name: "{{server_name}}"
    web_root: "{{web_root}}"

  tasks:
    - name: Install Nginx
      apt:
        name: nginx
        state: present
        update_cache: yes

    - name: Ensure Nginx is started and enabled
      systemd:
        name: nginx
        state: started
        enabled: yes

    - name: Create default site config
      copy:
        dest: /etc/nginx/sites-available/default
        content: |
          server {
              listen 80 default_server;
              listen [::]:80 default_server;

              root {{ web_root }};
              index index.html index.htm index.php;

              server_name {{ server_name }};

              location / {
                  try_files $uri $uri/ =404;
              }
          }
      notify: Reload Nginx

    - name: Create web root directory
      file:
        path: "{{ web_root }}"
        state: directory
        owner: "{{ nginx_user }}"
        group: "{{ nginx_user }}"
        mode: '0755'

    - name: Test Nginx configuration
      command: nginx -t
      register: nginx_test
      changed_when: false

  handlers:
    - name: Reload Nginx
      systemd:
        name: nginx
        state: reloaded
"""
    },
    {
        "id": "redis",
        "name": "Install Redis",
        "description": "Install and configure Redis server",
        "category": "Database",
        "icon": "redis",
        "variables": [
            {
                "name": "redis_port",
                "label": "Redis Port",
                "type": "text",
                "default": "6379",
                "description": "Port for Redis to listen on"
            },
            {
                "name": "redis_maxmemory",
                "label": "Max Memory",
                "type": "select",
                "default": "256mb",
                "options": [
                    {"value": "128mb", "label": "128 MB"},
                    {"value": "256mb", "label": "256 MB"},
                    {"value": "512mb", "label": "512 MB"},
                    {"value": "1gb", "label": "1 GB"},
                    {"value": "2gb", "label": "2 GB"},
                ],
                "description": "Maximum memory Redis can use"
            }
        ],
        "content": """---
- name: Install Redis
  hosts: all
  become: yes
  vars:
    redis_bind: 127.0.0.1
    redis_port: {{redis_port}}
    redis_maxmemory: {{redis_maxmemory}}
    redis_maxmemory_policy: allkeys-lru

  tasks:
    - name: Install Redis
      apt:
        name: redis-server
        state: present
        update_cache: yes

    - name: Configure Redis bind address
      lineinfile:
        path: /etc/redis/redis.conf
        regexp: '^bind'
        line: "bind {{ redis_bind }}"
      notify: Restart Redis

    - name: Configure Redis port
      lineinfile:
        path: /etc/redis/redis.conf
        regexp: '^port'
        line: "port {{ redis_port }}"
      notify: Restart Redis

    - name: Configure Redis max memory
      lineinfile:
        path: /etc/redis/redis.conf
        regexp: '^maxmemory '
        line: "maxmemory {{ redis_maxmemory }}"
      notify: Restart Redis

    - name: Configure Redis max memory policy
      lineinfile:
        path: /etc/redis/redis.conf
        regexp: '^maxmemory-policy'
        line: "maxmemory-policy {{ redis_maxmemory_policy }}"
      notify: Restart Redis

    - name: Ensure Redis is started and enabled
      systemd:
        name: redis-server
        state: started
        enabled: yes

    - name: Verify Redis is running
      command: redis-cli ping
      register: redis_ping
      changed_when: false
      failed_when: redis_ping.stdout != "PONG"

  handlers:
    - name: Restart Redis
      systemd:
        name: redis-server
        state: restarted
"""
    },
    {
        "id": "mysql",
        "name": "Install MySQL",
        "description": "Install MySQL 8.0 database server",
        "category": "Database",
        "icon": "mysql",
        "variables": [
            {
                "name": "mysql_root_password",
                "label": "Root Password",
                "type": "password",
                "default": "SecureRootPass123!",
                "description": "MySQL root password"
            },
            {
                "name": "mysql_database",
                "label": "Database Name",
                "type": "text",
                "default": "myapp",
                "description": "Name of database to create"
            },
            {
                "name": "mysql_user",
                "label": "Database User",
                "type": "text",
                "default": "appuser",
                "description": "Database user to create"
            },
            {
                "name": "mysql_user_password",
                "label": "User Password",
                "type": "password",
                "default": "AppUserPass123!",
                "description": "Password for database user"
            }
        ],
        "content": """---
- name: Install MySQL
  hosts: all
  become: yes
  vars:
    mysql_root_password: "{{mysql_root_password}}"
    mysql_database: "{{mysql_database}}"
    mysql_user: "{{mysql_user}}"
    mysql_user_password: "{{mysql_user_password}}"

  tasks:
    - name: Install MySQL and Python MySQL library
      apt:
        name:
          - mysql-server
          - mysql-client
          - python3-pymysql
        state: present
        update_cache: yes

    - name: Ensure MySQL is started and enabled
      systemd:
        name: mysql
        state: started
        enabled: yes

    - name: Set MySQL root password
      mysql_user:
        name: root
        password: "{{ mysql_root_password }}"
        login_unix_socket: /var/run/mysqld/mysqld.sock
        host_all: yes
        state: present
      ignore_errors: yes

    - name: Create .my.cnf for root
      copy:
        dest: /root/.my.cnf
        content: |
          [client]
          user=root
          password={{ mysql_root_password }}
        mode: '0600'

    - name: Create database
      mysql_db:
        name: "{{ mysql_database }}"
        state: present
        login_unix_socket: /var/run/mysqld/mysqld.sock

    - name: Create user
      mysql_user:
        name: "{{ mysql_user }}"
        password: "{{ mysql_user_password }}"
        priv: "{{ mysql_database }}.*:ALL"
        host: localhost
        state: present
        login_unix_socket: /var/run/mysqld/mysqld.sock

    - name: Display MySQL status
      command: mysqladmin status
      register: mysql_status
      changed_when: false

    - name: Show MySQL status
      debug:
        msg: "{{ mysql_status.stdout }}"
"""
    },
    {
        "id": "postgresql",
        "name": "Install PostgreSQL",
        "description": "Install PostgreSQL database server",
        "category": "Database",
        "icon": "postgresql",
        "variables": [
            {
                "name": "postgresql_version",
                "label": "PostgreSQL Version",
                "type": "select",
                "default": "15",
                "options": [
                    {"value": "16", "label": "16 (Latest)"},
                    {"value": "15", "label": "15 (Recommended)"},
                    {"value": "14", "label": "14"},
                    {"value": "13", "label": "13"},
                ],
                "description": "PostgreSQL major version"
            },
            {
                "name": "pg_database",
                "label": "Database Name",
                "type": "text",
                "default": "myapp",
                "description": "Name of database to create"
            },
            {
                "name": "pg_user",
                "label": "Database User",
                "type": "text",
                "default": "appuser",
                "description": "Database user to create"
            },
            {
                "name": "pg_password",
                "label": "User Password",
                "type": "password",
                "default": "AppUserPass123!",
                "description": "Password for database user"
            }
        ],
        "content": """---
- name: Install PostgreSQL
  hosts: all
  become: yes
  vars:
    postgresql_version: "{{postgresql_version}}"
    pg_database: "{{pg_database}}"
    pg_user: "{{pg_user}}"
    pg_password: "{{pg_password}}"

  tasks:
    - name: Install PostgreSQL and dependencies
      apt:
        name:
          - "postgresql-{{ postgresql_version }}"
          - postgresql-contrib
          - python3-psycopg2
          - libpq-dev
        state: present
        update_cache: yes

    - name: Ensure PostgreSQL is started and enabled
      systemd:
        name: postgresql
        state: started
        enabled: yes

    - name: Create database
      become_user: postgres
      postgresql_db:
        name: "{{ pg_database }}"
        state: present

    - name: Create user
      become_user: postgres
      postgresql_user:
        name: "{{ pg_user }}"
        password: "{{ pg_password }}"
        state: present

    - name: Grant privileges
      become_user: postgres
      postgresql_privs:
        database: "{{ pg_database }}"
        type: database
        privs: ALL
        role: "{{ pg_user }}"

    - name: Display PostgreSQL version
      become_user: postgres
      command: psql --version
      register: pg_version
      changed_when: false

    - name: Show PostgreSQL version
      debug:
        msg: "{{ pg_version.stdout }}"
"""
    },
    {
        "id": "docker",
        "name": "Install Docker",
        "description": "Install Docker Engine and Docker Compose",
        "category": "Container",
        "icon": "docker",
        "variables": [
            {
                "name": "docker_user",
                "label": "Docker User",
                "type": "text",
                "default": "{{ ansible_user }}",
                "description": "User to add to docker group"
            }
        ],
        "content": """---
- name: Install Docker
  hosts: all
  become: yes
  vars:
    docker_users:
      - "{{ ansible_user }}"

  tasks:
    - name: Install required packages
      apt:
        name:
          - apt-transport-https
          - ca-certificates
          - curl
          - gnupg
          - lsb-release
        state: present
        update_cache: yes

    - name: Add Docker GPG key
      apt_key:
        url: https://download.docker.com/linux/ubuntu/gpg
        state: present

    - name: Add Docker repository
      apt_repository:
        repo: "deb [arch=amd64] https://download.docker.com/linux/ubuntu {{ ansible_distribution_release }} stable"
        state: present
        filename: docker

    - name: Install Docker Engine
      apt:
        name:
          - docker-ce
          - docker-ce-cli
          - containerd.io
          - docker-buildx-plugin
          - docker-compose-plugin
        state: present
        update_cache: yes

    - name: Add users to docker group
      user:
        name: "{{ item }}"
        groups: docker
        append: yes
      loop: "{{ docker_users }}"

    - name: Ensure Docker is started and enabled
      systemd:
        name: docker
        state: started
        enabled: yes

    - name: Verify Docker installation
      command: docker --version
      register: docker_version
      changed_when: false

    - name: Verify Docker Compose installation
      command: docker compose version
      register: compose_version
      changed_when: false

    - name: Display versions
      debug:
        msg:
          - "{{ docker_version.stdout }}"
          - "{{ compose_version.stdout }}"
"""
    },
    {
        "id": "certbot",
        "name": "Install Certbot (SSL)",
        "description": "Install Certbot for Let's Encrypt SSL certificates",
        "category": "Security",
        "icon": "lock",
        "variables": [
            {
                "name": "certbot_email",
                "label": "Email Address",
                "type": "text",
                "default": "admin@example.com",
                "description": "Email for Let's Encrypt notifications"
            },
            {
                "name": "certbot_domain",
                "label": "Domain Name",
                "type": "text",
                "default": "example.com",
                "description": "Domain to obtain certificate for"
            }
        ],
        "content": """---
- name: Install Certbot
  hosts: all
  become: yes
  vars:
    certbot_email: "{{certbot_email}}"
    certbot_domain: "{{certbot_domain}}"

  tasks:
    - name: Install Certbot and Nginx plugin
      apt:
        name:
          - certbot
          - python3-certbot-nginx
        state: present
        update_cache: yes

    - name: Check if certificate exists
      stat:
        path: "/etc/letsencrypt/live/{{ certbot_domain }}/fullchain.pem"
      register: cert_file

    - name: Obtain SSL certificate (Nginx)
      command: >
        certbot --nginx
        --non-interactive
        --agree-tos
        --email {{ certbot_email }}
        -d {{ certbot_domain }}
      when: not cert_file.stat.exists
      notify: Reload Nginx

    - name: Setup auto-renewal cron job
      cron:
        name: "Certbot auto-renewal"
        minute: "0"
        hour: "3"
        job: "certbot renew --quiet --post-hook 'systemctl reload nginx'"

    - name: Test renewal
      command: certbot renew --dry-run
      register: renewal_test
      changed_when: false

  handlers:
    - name: Reload Nginx
      systemd:
        name: nginx
        state: reloaded
"""
    },
    {
        "id": "ufw",
        "name": "Configure UFW Firewall",
        "description": "Setup UFW firewall with common rules",
        "category": "Security",
        "icon": "shield",
        "variables": [
            {
                "name": "allow_http",
                "label": "Allow HTTP (80)",
                "type": "boolean",
                "default": True,
                "description": "Allow incoming HTTP traffic"
            },
            {
                "name": "allow_https",
                "label": "Allow HTTPS (443)",
                "type": "boolean",
                "default": True,
                "description": "Allow incoming HTTPS traffic"
            }
        ],
        "content": """---
- name: Configure UFW Firewall
  hosts: all
  become: yes
  vars:
    ufw_allowed_ports:
      - { port: 22, proto: tcp, comment: "SSH" }
      - { port: 80, proto: tcp, comment: "HTTP" }
      - { port: 443, proto: tcp, comment: "HTTPS" }
    ufw_rate_limit_ssh: yes

  tasks:
    - name: Install UFW
      apt:
        name: ufw
        state: present
        update_cache: yes

    - name: Set default policies
      ufw:
        direction: "{{ item.direction }}"
        policy: "{{ item.policy }}"
      loop:
        - { direction: incoming, policy: deny }
        - { direction: outgoing, policy: allow }

    - name: Allow specified ports
      ufw:
        rule: allow
        port: "{{ item.port }}"
        proto: "{{ item.proto }}"
        comment: "{{ item.comment }}"
      loop: "{{ ufw_allowed_ports }}"

    - name: Enable rate limiting for SSH
      ufw:
        rule: limit
        port: 22
        proto: tcp
      when: ufw_rate_limit_ssh

    - name: Enable UFW
      ufw:
        state: enabled

    - name: Show UFW status
      command: ufw status verbose
      register: ufw_status
      changed_when: false

    - name: Display firewall rules
      debug:
        msg: "{{ ufw_status.stdout_lines }}"
"""
    },
    {
        "id": "users",
        "name": "Manage Users",
        "description": "Create and manage system users with SSH keys",
        "category": "System",
        "icon": "users",
        "variables": [
            {
                "name": "username",
                "label": "Username",
                "type": "text",
                "default": "developer",
                "description": "System username to create"
            },
            {
                "name": "user_shell",
                "label": "Shell",
                "type": "select",
                "default": "/bin/bash",
                "options": [
                    {"value": "/bin/bash", "label": "Bash"},
                    {"value": "/bin/zsh", "label": "Zsh"},
                    {"value": "/bin/sh", "label": "Sh"},
                ],
                "description": "Default shell for user"
            },
            {
                "name": "add_sudo",
                "label": "Add to Sudo Group",
                "type": "boolean",
                "default": True,
                "description": "Give user sudo privileges"
            }
        ],
        "content": """---
- name: Manage System Users
  hosts: all
  become: yes
  vars:
    users:
      - name: developer
        groups:
          - sudo
          - docker
        shell: /bin/bash
        ssh_keys:
          - "ssh-rsa AAAAB... user@example.com"
        state: present
      - name: deployer
        groups:
          - www-data
        shell: /bin/bash
        ssh_keys: []
        state: present

  tasks:
    - name: Create user groups
      group:
        name: "{{ item }}"
        state: present
      loop:
        - developers
        - deployers

    - name: Create users
      user:
        name: "{{ item.name }}"
        groups: "{{ item.groups | default([]) }}"
        shell: "{{ item.shell | default('/bin/bash') }}"
        create_home: yes
        state: "{{ item.state | default('present') }}"
      loop: "{{ users }}"

    - name: Set up SSH authorized keys
      authorized_key:
        user: "{{ item.0.name }}"
        key: "{{ item.1 }}"
        state: present
      loop: "{{ users | subelements('ssh_keys', skip_missing=True) }}"
      when: item.0.state | default('present') == 'present'

    - name: Configure sudo access
      lineinfile:
        path: /etc/sudoers.d/{{ item.name }}
        line: "{{ item.name }} ALL=(ALL) NOPASSWD:ALL"
        create: yes
        validate: 'visudo -cf %s'
      loop: "{{ users }}"
      when:
        - item.state | default('present') == 'present'
        - "'sudo' in item.groups | default([])"
"""
    },
    {
        "id": "update",
        "name": "System Update",
        "description": "Update and upgrade system packages",
        "category": "System",
        "icon": "refresh",
        "variables": [
            {
                "name": "reboot_if_required",
                "label": "Reboot if Required",
                "type": "boolean",
                "default": False,
                "description": "Automatically reboot if kernel update requires it"
            },
            {
                "name": "auto_remove",
                "label": "Auto Remove Old Packages",
                "type": "boolean",
                "default": True,
                "description": "Remove unused packages after upgrade"
            }
        ],
        "content": """---
- name: System Update
  hosts: all
  become: yes
  vars:
    reboot_if_required: no
    auto_remove: yes

  tasks:
    - name: Update apt cache
      apt:
        update_cache: yes
        cache_valid_time: 3600

    - name: Upgrade all packages
      apt:
        upgrade: dist
        autoremove: "{{ auto_remove }}"
      register: upgrade_result

    - name: Display upgraded packages
      debug:
        msg: "{{ upgrade_result.stdout_lines }}"
      when: upgrade_result.changed

    - name: Check if reboot is required
      stat:
        path: /var/run/reboot-required
      register: reboot_required

    - name: Reboot if required
      reboot:
        msg: "Rebooting due to kernel update"
        reboot_timeout: 300
      when:
        - reboot_required.stat.exists
        - reboot_if_required

    - name: Clean up apt cache
      apt:
        autoclean: yes

    - name: Display system info
      debug:
        msg:
          - "Hostname: {{ ansible_hostname }}"
          - "OS: {{ ansible_distribution }} {{ ansible_distribution_version }}"
          - "Kernel: {{ ansible_kernel }}"
"""
    },
    {
        "id": "laravel",
        "name": "Laravel Setup",
        "description": "Setup Laravel application with Nginx and PHP-FPM",
        "category": "Framework",
        "icon": "laravel",
        "variables": [
            {
                "name": "app_name",
                "label": "Application Name",
                "type": "text",
                "default": "myapp",
                "description": "Laravel application name"
            },
            {
                "name": "app_domain",
                "label": "Domain Name",
                "type": "text",
                "default": "myapp.local",
                "description": "Domain for the application"
            },
            {
                "name": "php_version",
                "label": "PHP Version",
                "type": "select",
                "default": "8.2",
                "options": [
                    {"value": "8.3", "label": "8.3 (Latest)"},
                    {"value": "8.2", "label": "8.2 (Recommended)"},
                    {"value": "8.1", "label": "8.1"},
                ],
                "description": "PHP version to use"
            }
        ],
        "content": """---
- name: Laravel Application Setup
  hosts: all
  become: yes
  vars:
    app_name: myapp
    app_domain: myapp.local
    app_path: /var/www/{{ app_name }}
    php_version: "8.2"
    db_name: "{{ app_name }}"
    db_user: "{{ app_name }}"
    db_password: "SecurePassword123"

  tasks:
    - name: Install PHP and extensions
      apt:
        name:
          - php{{ php_version }}-fpm
          - php{{ php_version }}-cli
          - php{{ php_version }}-mysql
          - php{{ php_version }}-pgsql
          - php{{ php_version }}-sqlite3
          - php{{ php_version }}-curl
          - php{{ php_version }}-gd
          - php{{ php_version }}-mbstring
          - php{{ php_version }}-xml
          - php{{ php_version }}-zip
          - php{{ php_version }}-bcmath
          - php{{ php_version }}-redis
        state: present
        update_cache: yes

    - name: Create application directory
      file:
        path: "{{ app_path }}"
        state: directory
        owner: www-data
        group: www-data
        mode: '0755'

    - name: Create Nginx config for Laravel
      copy:
        dest: /etc/nginx/sites-available/{{ app_name }}
        content: |
          server {
              listen 80;
              server_name {{ app_domain }};
              root {{ app_path }}/public;

              add_header X-Frame-Options "SAMEORIGIN";
              add_header X-Content-Type-Options "nosniff";

              index index.php;
              charset utf-8;

              location / {
                  try_files $uri $uri/ /index.php?$query_string;
              }

              location = /favicon.ico { access_log off; log_not_found off; }
              location = /robots.txt  { access_log off; log_not_found off; }

              error_page 404 /index.php;

              location ~ \\.php$ {
                  fastcgi_pass unix:/var/run/php/php{{ php_version }}-fpm.sock;
                  fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
                  include fastcgi_params;
              }

              location ~ /\\.(?!well-known).* {
                  deny all;
              }
          }
      notify: Reload Nginx

    - name: Enable site
      file:
        src: /etc/nginx/sites-available/{{ app_name }}
        dest: /etc/nginx/sites-enabled/{{ app_name }}
        state: link
      notify: Reload Nginx

    - name: Set directory permissions
      file:
        path: "{{ item }}"
        state: directory
        owner: www-data
        group: www-data
        mode: '0775'
        recurse: yes
      loop:
        - "{{ app_path }}/storage"
        - "{{ app_path }}/bootstrap/cache"
      ignore_errors: yes

  handlers:
    - name: Reload Nginx
      systemd:
        name: nginx
        state: reloaded
"""
    },
]


def get_all_templates() -> List[Dict]:
    """Get all available playbook templates"""
    return PLAYBOOK_TEMPLATES


def get_template_by_id(template_id: str) -> Dict | None:
    """Get a specific template by ID"""
    for template in PLAYBOOK_TEMPLATES:
        if template["id"] == template_id:
            return template
    return None


def get_templates_by_category(category: str) -> List[Dict]:
    """Get templates filtered by category"""
    return [t for t in PLAYBOOK_TEMPLATES if t["category"].lower() == category.lower()]


def get_categories() -> List[str]:
    """Get all unique categories"""
    return list(set(t["category"] for t in PLAYBOOK_TEMPLATES))
