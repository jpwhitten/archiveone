// Fades the page in when the site is first opened. Moving between pages after that is
// instant: replaying the fade on every click made browsing the prints feel slower.
export default function PageTransition({ children }: { children: React.ReactNode }) {
  return <div className="animate-page-in">{children}</div>
}
