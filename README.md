# Eight Arms, One Ramen Pot

![make.fun](https://make.fun/badge/u-bryanphan-eight-arms-one-ramen-pot-918097a0.svg)
![rank](https://make.fun/badge/u-bryanphan-eight-arms-one-ramen-pot-918097a0/lowaxwel-lab/eight-arms-ramen-pot/rank.svg)
![reward](https://make.fun/badge/u-bryanphan-eight-arms-one-ramen-pot-918097a0/lowaxwel-lab/eight-arms-ramen-pot/reward.svg)

Entry for the make.fun bounty **"Eight Arms, One Ramen Pot"**:
https://make.fun/bounty/u-bryanphan-eight-arms-one-ramen-pot-918097a0

One square picture, painted by a program: a focused octopus chef in a
headband and apron runs a busy ramen kitchen under warm lantern light.
All eight arms work at once — one holds a bowl, one lifts noodles with
chopsticks, one ladles, one pours broth from a kettle, one cracks an
egg, one rings the service bell, and two serve steaming bowls across
the counter to a pair of waiting cat customers. The one big pot,
marked with an 8, bubbles in the middle.

## Run it

```
MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/picture.png, 800x800
```

No dependencies, no network, deterministic: every run paints the same
picture byte for byte. `main.ts` holds a tiny rasteriser (rects,
ellipses, rings, polygons, thick curves, a 5x7 bitmap font) and a
hand-rolled PNG encoder on Node's standard library.

## License

MIT — see [LICENSE](LICENSE).
