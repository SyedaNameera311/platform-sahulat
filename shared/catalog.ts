export type ServiceItem = {
  id: string;
  title: string;
  category: string;
  provider: string;
  city: string;
  price: number;
  duration: string;
  rating: string;
  reviews: number;
  description: string;
  image: string;
  accent: string;
};

export const categories = [
  { name: "Cleaning", icon: "sparkles", color: "mint" },
  { name: "Plumbing", icon: "droplet", color: "blue" },
  { name: "Electrical", icon: "zap", color: "yellow" },
  { name: "AC repair", icon: "wind", color: "violet" },
  { name: "Beauty", icon: "heart", color: "rose" },
  { name: "Painting", icon: "paintbrush", color: "orange" },
  { name: "Appliance repair", icon: "wrench", color: "sky" },
  { name: "Carpentry", icon: "hammer", color: "sand" },
];

export const starterServices: ServiceItem[] = [
  { id: "clean-deep", title: "Deep home cleaning", category: "Cleaning", provider: "Sara Khan", city: "Karachi", price: 4000, duration: "3 hours", rating: "4.9", reviews: 48, description: "A top-to-bottom refresh for kitchens, bathrooms and every room in between. Supplies included.", image: "photo-1581578731548-c64695cc6952", accent: "mint" },
  { id: "plumb-leak", title: "Leak repair & pipe fitting", category: "Plumbing", provider: "Ali Raza", city: "Karachi", price: 1500, duration: "90 min", rating: "4.8", reviews: 36, description: "Fast diagnosis and a lasting fix for dripping taps, pipe leaks and fittings.", image: "photo-1607472586893-edb57bdc0e39", accent: "blue" },
  { id: "clean-kitchen", title: "Kitchen & bathroom reset", category: "Cleaning", provider: "Sara Khan", city: "Karachi", price: 1800, duration: "2 hours", rating: "4.7", reviews: 20, description: "A focused clean for the two rooms that work the hardest. Thoughtful, detailed and reliable.", image: "photo-1556911220-e15b29be8c8f", accent: "rose" },
  { id: "electric-safe", title: "Electrical safety check", category: "Electrical", provider: "Hamza Malik", city: "Lahore", price: 2200, duration: "1 hour", rating: "4.9", reviews: 29, description: "Switches, sockets and circuit checks from a certified local electrician.", image: "photo-1621905251189-08b45d6a269e", accent: "yellow" },
  { id: "ac-service", title: "AC service & tune-up", category: "AC repair", provider: "Usman Tariq", city: "Karachi", price: 2800, duration: "2 hours", rating: "4.8", reviews: 41, description: "Filter cleaning, cooling check and a proper tune-up to get your AC ready for the heat.", image: "photo-1631545806609-3c5f3e6e6e2b", accent: "sky" },
  { id: "plumb-fittings", title: "Bathroom fittings install", category: "Plumbing", provider: "Ali Raza", city: "Lahore", price: 2500, duration: "2 hours", rating: "4.6", reviews: 14, description: "Neat installation for taps, shower heads and bathroom fixtures, finished with care.", image: "photo-1620626011761-996317b8d101", accent: "violet" },
  { id: "beauty-home", title: "At-home beauty session", category: "Beauty", provider: "Ayesha Noor", city: "Karachi", price: 3200, duration: "90 min", rating: "4.9", reviews: 53, description: "A private, relaxing beauty appointment at your home, scheduled around your day.", image: "photo-1487412947147-5cebf100ffc2", accent: "rose" },
  { id: "paint-room", title: "One-room refresh paint", category: "Painting", provider: "Bilal Ahmed", city: "Islamabad", price: 6500, duration: "1 day", rating: "4.7", reviews: 18, description: "A clean, careful repaint for one room. Includes prep and an end-of-day walkthrough.", image: "photo-1562259949-e8e7689d7828", accent: "orange" },
];

export const money = (value: number) => `Rs ${Number(value).toLocaleString("en-PK")}`;
