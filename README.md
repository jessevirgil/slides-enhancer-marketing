# Slides Enhancer for Google Slides

[**Try Slides Enhancer at slidesenhancer.com**](https://slidesenhancer.com/)

Slides Enhancer is a Chrome extension for editing in Google Slides. This repository hosts its public website and interactive demo. Adjust the corner radius on the opening illustration, then test the six tools on a sample deck. The demo runs in your browser without signing in, installing the extension or opening a real presentation.

| Try a tool | What you can do in the demo |
| --- | --- |
| [Wider canvas](https://slidesenhancer.com/#canvas) | Hide the insertion toolbar and watch the slide expand at Fit zoom. |
| [Rounded corners](https://slidesenhancer.com/#corners) | Set a radius for all four corners or adjust them individually. Save the result as a PNG. |
| [Dark mode](https://slidesenhancer.com/#theme) | Compare five palettes, set a schedule and adjust brightness and contrast. |
| [Slide scrolling](https://slidesenhancer.com/#scrolling) | Prevent accidental slide changes and try the Option or Alt override. |
| [Hide prompt](https://slidesenhancer.com/#prompt) | Compare dismissing “Enhance this slide” once with keeping it hidden. |
| [Download images](https://slidesenhancer.com/#downloads) | Save a sample PNG or JPEG from the toolbar or context menu. |

Each **See in Slides** button opens annotated screenshots of the extension in Google Slides. To use the tools in your own presentations, install [Slides Enhancer from the Chrome Web Store](https://chromewebstore.google.com/detail/slides-enhancer/dhfccolgpadpmcmdkbkhgbmdjfhgnnfn).

## Preview locally

Run this command from the repository root, then open [localhost:8000](http://localhost:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

There’s no build step. Use a local web server so the browser can export the sample artwork to a canvas and download it.

## Maintain the site

- `index.html` contains the page, interactive illustration, search metadata and social tags.
- `assets/site.css` and `assets/guide.js` control the responsive layout and demos.
- The sample images live in `assets/`. Walkthrough images in `assets/screens/` load when you open a screenshot. The highlight coordinates in `guide.js` use the original 1280 × 800 pixel grid.
- [The social preview](assets/slides-enhancer-share.png) is a 1200 × 630 PNG. Its editable [SVG source](assets/slides-enhancer-share.svg) sits beside it.

GitHub Pages publishes the root of `main` at [slidesenhancer.com](https://slidesenhancer.com/). The `CNAME` file specifies the custom domain. HTTPS is enforced in Pages settings.

Before publishing, check the six demos at desktop and phone widths, open the screenshot views, save both sample formats and confirm that **Add to Chrome** opens the correct store listing.
