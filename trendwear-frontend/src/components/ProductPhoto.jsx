// The product's photo, or woven strips until it has one. The pattern comes from
// the name, so a product always gets the same one.
function ProductPhoto({ name, image, alt = "" }) {
  if (image) return <img className="photo" src={image} alt={alt} loading="lazy" />;
  const pattern = [...name].reduce((sum, letter) => sum + letter.codePointAt(0), 0) % 4;
  return <div className={`photo weave weave-${pattern}`} aria-hidden="true" />;
}

export default ProductPhoto;
