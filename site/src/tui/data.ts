// The made-up machines of the demo, the same as in `tests/fixtures/`.

export type Host = {
  alias: string;
  user: string;
  address: string;
  managed: boolean;
  port?: number;
  jump?: string;
  /** Whether the host names an IdentityFile; the others use OpenSSH's defaults. */
  identity?: boolean;
  /** Listening ports, and whether they listen on loopback only. */
  ports: [port: number, loopback?: boolean][];
};

export const hosts: Host[] = [
  { alias: 'bastion', user: 'deploy', address: '203.0.113.11', managed: false, identity: true, ports: [[9100]] },
  { alias: 'build', user: 'ci', address: '203.0.113.16', managed: false, ports: [] },
  { alias: 'prod-db', user: 'deploy', address: '203.0.113.12', managed: true, jump: 'bastion', identity: true, ports: [[5432, true], [9100]] },
  { alias: 'pve', user: 'deploy', address: '203.0.113.15', managed: true, ports: [[8006], [9100]] },
  { alias: 'staging', user: 'deploy', address: '203.0.113.13', managed: true, port: 2222, ports: [[3000, true], [9100]] },
  { alias: 'web-01', user: 'deploy', address: '203.0.113.14', managed: true, identity: true, ports: [[80], [3000, true], [3001], [9100]] },
];

export type Forward = {
  name: string;
  host: string;
  reaches: string;
  /** `-L` with a destination, or `-D`. */
  local: number;
  destination?: string;
  /** How a forward to a container is described; its destination is the container's address. */
  container?: string;
};

export const tunnels: Forward[] = [
  { name: 'db', host: 'prod-db', reaches: 'prod-db', local: 5432, destination: 'localhost:5432' },
  { name: 'grafana', host: 'web-01', reaches: 'web-01', local: 3000, destination: 'localhost:3000' },
  { name: 'socks', host: 'bastion', reaches: 'bastion', local: 1080 },
];

export type Container = {
  /** How the list shows it. */
  label: string;
  name: string;
  id: string;
  image?: string;
  status: string;
  ports?: string;
  project?: string;
  service?: string;
  dir?: string;
  networks?: string;
  /** What `f` suggests: the port, the host's port when it is published, and the address used. */
  offers?: [port: number, published: number | null, address: string][];
};

const shop = { image: 'shop/api:2.14', project: 'shop', dir: '/srv/shop', networks: 'shop_default' };

export const containers: Record<string, Record<string, Container[]>> = {
  Docker: {
    'web-01': [
      { ...shop, label: 'api#1', name: 'shop-api-1', id: '9a8b7c6d5e4f6b29dce121a58150d08fe60e8ebf06e4535b02eec29c154fa043', status: 'Up 3 days (healthy)', ports: '8080/tcp', service: 'api', offers: [[8080, null, '172.18.0.4']] },
      { ...shop, label: 'api#2', name: 'shop-api-2', id: '9a8b7c6d5e4fea2d11cecd393e3a2471998f3c1a2093d3c2b9cb15ec14e3fbfb', status: 'Up 3 days (healthy)', ports: '8080/tcp', service: 'api', offers: [[8080, null, '172.18.0.5']] },
      { ...shop, label: 'postgres', name: 'shop-postgres-1', id: '7e6d5c4b3a293a015ff24500ddd16f2ff1c513bb1f1e834d3b9b0f245adefc66', image: 'postgres:17', status: 'Up 12 days (healthy)', ports: '5432/tcp', service: 'postgres', offers: [[5432, null, '172.18.0.3']] },
      { ...shop, label: 'web', name: 'shop-web-1', id: '4f1c2a9b7d3e82b0c7ed96f84fcccd357414b23c792b55fef7a113e04928f6ad', image: 'nginx:1.27', status: 'Up 3 days', ports: '0.0.0.0:80->80/tcp', service: 'web', offers: [[80, 80, 'localhost']] },
      { label: 'uptime', name: 'uptime', id: 'c0ffee123456a08275f2c8995c66cc8f74e8ef8dafc321b19c9c13777c2691c9', image: 'louislam/uptime-kuma:1', status: 'Up 12 days (healthy)', ports: '0.0.0.0:3001->3001/tcp', networks: 'bridge', offers: [[3001, 3001, 'localhost']] },
    ],
    '': [
      { label: 'app', name: 'notes-app-1', id: '5a4b3c2d1e0fc9bdd617b8431ebe62a515b04073a4e6e4f71f19458fed7a4448', image: 'node:22', status: 'Up 2 hours', ports: '127.0.0.1:4321->4321/tcp', project: 'notes', service: 'app', dir: '/home/deploy/notes', networks: 'notes_default' },
      { label: 'redis', name: 'notes-redis-1', id: '6b5a4c3d2e1f70ed2294b86897cc5eb7fe5ebfecfe1b61cc84d1250b74596533', image: 'redis:7', status: 'Up 2 hours', ports: '6379/tcp', project: 'notes', service: 'redis', dir: '/home/deploy/notes', networks: 'notes_default' },
    ],
  },
  Podman: {},
  Proxmox: {
    pve: [
      { label: 'git', name: 'git', id: '101', status: 'running' },
      { label: 'mail', name: 'mail', id: '104', status: 'running' },
    ],
  },
};
