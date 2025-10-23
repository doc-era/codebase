import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Doc Era - Gestão Documental",
    short_name: "Doc Era",
    description: "Sistema de gestão documental para PMEs",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#6d4aff",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
