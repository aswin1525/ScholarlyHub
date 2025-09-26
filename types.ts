
export interface Author {
  name: string;
}

export interface Paper {
  id: string;
  title: string;
  authors: Author[];
  abstract: string;
  publicationDate: string;
  category: string;
  pdfLink: string;
}

export enum View {
  Home = 'Home',
  Wishlist = 'Wishlist',
  History = 'History',
}
