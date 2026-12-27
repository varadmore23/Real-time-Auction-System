import React from 'react';
import { Link } from 'react-router-dom';
import Picture from './Picture';

/** A lot in a list: picture, title with a line below it, and a price with a tag on the right. */
export default function LotRow({ id, image, title, line, price, tag }) {
  return (
    <Link className="row" to={`/auctions/${id}`}>
      <div className="row__image"><Picture src={image} alt="" /></div>
      <div><div className="row__title">{title}</div><div className="row__line">{line}</div></div>
      <div className="row__end"><span className="row__price">{price}</span>{tag}</div>
    </Link>
  );
}
