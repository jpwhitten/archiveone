// While a page's photographs are fetched: a quiet placeholder in the shape of the grid, so
// the page doesn't jump when they arrive.
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="px-6 pt-10 pb-16 md:pt-14">
      <div className="h-9 w-48 animate-pulse bg-mist motion-reduce:animate-none md:h-10" />
      <div className="mt-4 h-3 w-24 animate-pulse bg-mist motion-reduce:animate-none" />
      <div className="mt-10 columns-2 gap-4 md:gap-8">
        {[0.8, 1.25, 1, 0.75, 1.3, 0.9].map((ratio, i) => (
          <div key={i} className="mb-8 animate-pulse bg-mist motion-reduce:animate-none md:mb-12" style={{ aspectRatio: ratio }} />
        ))}
      </div>
    </div>
  )
}
