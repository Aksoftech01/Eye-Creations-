import "@fontsource/poppins/400.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "./style.css";
export const metadata = {
  title: "Eye Creations | Personalized gifts in Delhi NCR",
  description:
    "Customize T-shirts, photo mugs, frames and gifts for personal occasions or corporate orders.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
