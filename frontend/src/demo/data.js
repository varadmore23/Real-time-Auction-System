/** People and lots for demo mode. Prices are in rupees, durations in minutes. */

export const PERSONAS = [
  { id: 'demo-collector', username: 'meera_k', email: 'meera@demo.example', label: 'Collector', about: 'Bid and win' },
  { id: 'demo-seller', username: 'arjun_antiques', email: 'arjun@demo.example', label: 'Seller', about: 'Watch your lots sell', verified: true },
  { id: 'demo-admin', username: 'admin', email: 'admin@demo.example', label: 'Admin', about: 'Run the saleroom', role: 'ADMIN' },
];

export const BIDDERS = [
  { id: 'demo-b1', username: 'devika.r' },
  { id: 'demo-b2', username: 'old_delhi_finds' },
  { id: 'demo-b3', username: 'farhan_s' },
  { id: 'demo-b4', username: 'tara_vintage' },
  { id: 'demo-b5', username: 'rohan.m' },
  { id: 'demo-b6', username: 'the_kolkata_shelf' },
  { id: 'demo-b7', username: 'ishaan77' },
];

export const HOUSE = [
  { id: 'demo-s1', username: 'chor_bazaar_co', verified: true },
  { id: 'demo-s2', username: 'nilgiri_estate', verified: true },
  { id: 'demo-s3', username: 'spare_room_sale' },
];

export const LOTS = [
  {
    image: 'gramophone', seller: 'demo-s1', price: 14500, worth: 24000,
    title: 'Brass-horn gramophone, 1930s',
    description: 'Hand-wound tabletop gramophone with its original brass horn and teak case. The spring was serviced last year and it plays 78s at a steady speed. Light tarnish on the horn, one repaired corner on the case. Comes with four shellac records.',
  },
  {
    image: 'rug', seller: 'demo-s2', price: 8200, worth: 15500,
    title: 'Handwoven wool dhurrie, 6 × 9 ft',
    description: 'Flat-woven wool dhurrie in madder red, indigo and natural cream. Reversible, with even wear and no holes. Cleaned and stored rolled. The fringe on one end is slightly shorter than the other.',
  },
  {
    image: 'camera', seller: 'demo-seller', price: 11800, worth: 19000,
    title: '35 mm rangefinder camera with 50 mm lens',
    description: 'Fully mechanical rangefinder. Shutter speeds sound right from 1s to 1/500, the glass is clear, and the focus patch is bright. Leatherette is original. Includes a strap and a metal lens cap.',
  },
  {
    image: 'watch', seller: 'demo-s1', price: 6400, worth: 12500,
    title: 'Hand-wound steel dress watch, 1965',
    description: 'A 34 mm steel case with a silvered dial that has aged to a warm cream. Runs about ten seconds fast a day. New leather strap, original crown. No box or papers.',
  },
  {
    image: 'typewriter', seller: 'demo-seller', price: 5200, worth: 9800,
    title: 'Portable typewriter in teal enamel',
    description: 'Every key types and the carriage returns cleanly. Fresh ribbon fitted. The carry case closes but its handle has been replaced. Ideal for someone who wants to use it, not just look at it.',
  },
  {
    image: 'guitar', seller: 'demo-s3', price: 9500, worth: 16000,
    title: 'Parlour acoustic guitar, spruce top',
    description: 'Small-bodied parlour guitar with a warm, dry sound. The neck is straight and the action comfortable. Two hairline cracks in the top were cleated by a luthier and are stable. Padded bag included.',
  },
  {
    image: 'painting', seller: 'demo-s2', price: 18000, worth: 31000,
    title: '“Monsoon Street”, oil on canvas',
    description: 'A rain-soaked street at dusk, signed lower right. 60 × 80 cm, unframed, on its original stretcher. Bought directly from the painter in 1998; the receipt is included.',
  },
  {
    image: 'radio', seller: 'demo-s3', price: 4300, worth: 8200,
    title: 'Valve radio with walnut cabinet',
    description: 'Medium and short wave set with a glowing dial. Re-capped and safe to use on 230 V. The walnut veneer has been waxed, not refinished. A gentle hum when cold that settles in a minute.',
  },
  {
    image: 'vase', seller: 'demo-s2', price: 3600, worth: 7400,
    title: 'Jaipur blue pottery vase, 14 in',
    description: 'Quartz-body blue pottery with a painted floral band. No chips or restoration. The base is unglazed and signed by the workshop.',
  },
  {
    image: 'motorcycle', seller: 'demo-s1', price: 86000, worth: 104000,
    title: '1972 single-cylinder 350 motorcycle',
    description: 'Runs and rides. Matching engine and frame numbers, papers in order and tax paid. Repainted in the original maroon ten years ago. The front brake needs adjusting. Viewing in Mumbai by appointment.',
  },
  {
    image: 'chess', seller: 'demo-seller', price: 2800, worth: 6100,
    title: 'Rosewood chess set with folding board',
    description: 'Turned rosewood and boxwood pieces, weighted and felted. The king stands 3.75 inches. One black pawn is a well-matched replacement. The board folds and latches.',
  },
  {
    image: 'coin', seller: 'demo-s1', price: 1200, worth: 4200,
    title: 'Silver one-rupee coin, 1917',
    description: 'Struck silver, 11.66 g. Even grey toning with clear legends on both sides and light wear on the high points. Sold in a capsule.',
  },
];
