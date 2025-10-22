import "./globals.css";
import { clsx } from "clsx";
import { IBM_Plex_Sans } from "next/font/google";

const plexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "600", "700"],
  variable: "--font-plex"
});

export const metadata = {
  title: "Swiss Point-to-Point Fare Finder",
  description: "Search Swiss train fares and manage point-to-point pricing with Supabase."
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="bg-alpineGray">
      <body
        className={clsx(
          plexSans.variable,
          "min-h-screen font-sans antialiased"
        )}
      >
        <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-6 py-10">
          <header className="flex flex-col gap-3 pb-8">
            <h1 className="text-3xl font-bold uppercase tracking-[0.2em] text-nightBlue">
              Swiss Rail Fares
            </h1>
            <p className="text-sm text-nightBlue/70">
              Plan point-to-point journeys with precision inspired by Swiss punctuality.
            </p>
          </header>
          <main className="flex-1 rounded-2xl border border-nightBlue/10 bg-white p-8 shadow-md">
            {children}
          </main>
          <footer className="mt-8 text-xs text-nightBlue/60">
            Crafted with a Swiss design sensibility — clean lines, bold accents, timeless type.
          </footer>
        </div>
      </body>
    </html>
  );
}
