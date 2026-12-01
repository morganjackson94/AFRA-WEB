import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The pre-2027 VSL files were removed from /public (Dec 2026). Anything that
  // still links to them (old emails, DMs, embeds) gets the current video.
  async redirects() {
    return [
      { source: "/AFRA-VSL.mp4", destination: "/afra-vsl-2027.mp4", permanent: false },
      { source: "/AFRA-VSL-b.mp4", destination: "/afra-vsl-2027.mp4", permanent: false },
    ];
  },
};

export default nextConfig;
