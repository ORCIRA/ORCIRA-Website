const paths = {
  play: 'M6 3 20 12 6 21Z',
  pause: 'M8 4v16M16 4v16',
  user: 'M19 21v-2a7 5 0 0 0-14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  cloud: 'M6 19a5 5 0 0 1-1-9.9A7 7 0 0 1 18.8 10 4.5 4.5 0 0 1 18 19Z',
  mail: 'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2Zm-2 2 10 8L22 6',
  branch:
    'M14.5 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM7 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm15 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM10 7l-5.5 6v3.5M14 7l5.5 6v3.5',
  change: 'M4 5h16M4 12h16M4 19h16M8 3v4m8 3v4M10 17v4',
  file: 'M5 2h9l5 5v15H5ZM14 2v6h5M8 12h8m-8 4h6',
  import: 'M12 15V3m-5 5 5-5 5 5M4 14v6h16v-6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  steps: 'M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5',
  right: 'M4 12h16m-7-7 7 7-7 7',
  left: 'M20 12H4m7-7-7 7 7 7',
  more: 'm9 5 7 7-7 7',
  close: 'm6 6 12 12M6 18 18 6',
  yes: 'm3 13 6 6 12-14',
  no: 'M5 5l14 14M5 19 19 5',
  unknown: 'M8 8a4 4 0 1 1 6 3.5c-2 1-2 1.5-2 3.5m0 4v.2',
  limit: 'M12 3 1.5 21h21ZM12 10v4m0 3v.2',
};
export default function LabIcon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      fill="none"
    >
      <path d={paths[name]} />
    </svg>
  );
}
