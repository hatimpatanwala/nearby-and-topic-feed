/** One OpenStreetMap filter, e.g. ['amenity', 'pharmacy']. */
export type OsmTag = readonly [key: string, value: string];

export interface Category {
  id: string;
  label: string;
  /** Words and everyday needs that point to this category. Matched as whole words; the longest match wins. */
  phrases: readonly string[];
  tags: readonly OsmTag[];
  /** Places such as ATMs are useful even when the map has no name for them. */
  allowUnnamed?: boolean;
  /** Offered as a quick button. */
  quick?: boolean;
}

export const CATEGORIES: readonly Category[] = [
  { id: 'pharmacy', label: 'Pharmacies', quick: true, tags: [['amenity', 'pharmacy'], ['shop', 'chemist']],
    phrases: ['pharmacy', 'pharmacies', 'chemist', 'medical store', 'medical shop', 'medicine', 'medicines', 'tablets', 'painkiller', 'drugstore', 'prescription'] },
  { id: 'hospital', label: 'Hospitals', tags: [['amenity', 'hospital']],
    phrases: ['hospital', 'emergency', 'emergency room', 'casualty'] },
  { id: 'doctor', label: 'Doctors & clinics', quick: true, tags: [['amenity', 'doctors'], ['amenity', 'clinic'], ['healthcare', 'doctor']],
    phrases: ['doctor', 'clinic', 'physician', 'fever', 'not feeling well', 'feeling sick', 'unwell', 'health check'] },
  { id: 'dentist', label: 'Dentists', tags: [['amenity', 'dentist'], ['healthcare', 'dentist']],
    phrases: ['dentist', 'dental', 'toothache', 'tooth pain', 'teeth'] },
  { id: 'vet', label: 'Vets & pet care', tags: [['amenity', 'veterinary'], ['shop', 'pet']],
    phrases: ['vet', 'veterinary', 'pet shop', 'pet food', 'sick dog', 'sick cat', 'animal hospital'] },
  { id: 'grocery', label: 'Groceries', quick: true, tags: [['shop', 'supermarket'], ['shop', 'convenience'], ['shop', 'greengrocer'], ['shop', 'general']],
    phrases: ['grocery', 'groceries', 'supermarket', 'kirana', 'vegetables', 'fruit', 'fruits', 'milk', 'convenience store'] },
  { id: 'bakery', label: 'Bakeries', tags: [['shop', 'bakery'], ['shop', 'pastry']],
    phrases: ['bakery', 'bakeries', 'bread', 'cake', 'birthday cake', 'pastry'] },
  { id: 'restaurant', label: 'Restaurants', quick: true, tags: [['amenity', 'restaurant'], ['amenity', 'fast_food']],
    phrases: ['restaurant', 'food', 'lunch', 'dinner', 'breakfast', 'hungry', 'eat', 'place to eat', 'something to eat', 'takeaway', 'biryani', 'pizza'] },
  { id: 'cafe', label: 'Cafés', quick: true, tags: [['amenity', 'cafe']],
    phrases: ['cafe', 'coffee', 'tea', 'chai', 'coffee shop', 'place to work'] },
  { id: 'atm', label: 'ATMs & banks', quick: true, allowUnnamed: true, tags: [['amenity', 'atm'], ['amenity', 'bank']],
    phrases: ['atm', 'bank', 'cash', 'withdraw money', 'cash machine'] },
  { id: 'fuel', label: 'Fuel stations', allowUnnamed: true, tags: [['amenity', 'fuel']],
    phrases: ['petrol', 'petrol pump', 'fuel', 'diesel', 'gas station', 'cng'] },
  { id: 'charging', label: 'EV charging', allowUnnamed: true, tags: [['amenity', 'charging_station']],
    phrases: ['ev charging', 'charging station', 'charge my car', 'ev charger', 'electric car charging'] },
  { id: 'mechanic', label: 'Vehicle repair', quick: true, tags: [['shop', 'car_repair'], ['shop', 'motorcycle_repair'], ['shop', 'tyres'], ['craft', 'car_repair']],
    phrases: ['mechanic', 'garage', 'car repair', 'bike repair', 'puncture', 'flat tyre', 'flat tire', 'tyre', 'fix my car', 'fix my bike', 'car service'] },
  { id: 'electronics', label: 'Phone & electronics', tags: [['shop', 'mobile_phone'], ['shop', 'electronics'], ['shop', 'computer'], ['craft', 'electronics_repair']],
    phrases: ['mobile repair', 'phone repair', 'fix my phone', 'broken phone', 'phone screen', 'laptop repair', 'fix my laptop', 'electronics', 'phone charger', 'mobile shop', 'computer shop'] },
  { id: 'home-repair', label: 'Plumbers & electricians', tags: [['craft', 'plumber'], ['craft', 'electrician'], ['craft', 'carpenter'], ['craft', 'hvac']],
    phrases: ['plumber', 'electrician', 'carpenter', 'leaking tap', 'leaking pipe', 'ac repair'] },
  { id: 'hardware', label: 'Hardware stores', tags: [['shop', 'hardware'], ['shop', 'doityourself'], ['shop', 'paint'], ['shop', 'building_materials']],
    phrases: ['hardware', 'hardware store', 'tools', 'paint', 'cement', 'building material', 'building materials'] },
  { id: 'salon', label: 'Salons', quick: true, tags: [['shop', 'hairdresser'], ['shop', 'beauty']],
    phrases: ['salon', 'haircut', 'barber', 'hairdresser', 'parlour', 'beauty parlour', 'spa'] },
  { id: 'laundry', label: 'Laundry', tags: [['shop', 'laundry'], ['shop', 'dry_cleaning']],
    phrases: ['laundry', 'dry cleaning', 'dry cleaner', 'wash clothes', 'wash my clothes'] },
  { id: 'gym', label: 'Gyms', quick: true, tags: [['leisure', 'fitness_centre'], ['leisure', 'sports_centre']],
    phrases: ['gym', 'fitness', 'workout', 'work out', 'yoga'] },
  { id: 'hotel', label: 'Hotels & stays', tags: [['tourism', 'hotel'], ['tourism', 'guest_house'], ['tourism', 'hostel']],
    phrases: ['hotel', 'hostel', 'guest house', 'lodge', 'place to stay', 'somewhere to stay', 'room for the night'] },
  { id: 'clothes', label: 'Clothes & shoes', tags: [['shop', 'clothes'], ['shop', 'shoes'], ['shop', 'tailor'], ['craft', 'tailor']],
    phrases: ['clothes', 'clothing', 'shoes', 'shirt', 'dress', 'tailor', 'boutique'] },
  { id: 'books', label: 'Books & stationery', tags: [['shop', 'books'], ['shop', 'stationery'], ['shop', 'copyshop']],
    phrases: ['book', 'bookshop', 'bookstore', 'stationery', 'photocopy', 'xerox', 'print documents', 'printing'] },
  { id: 'school', label: 'Schools & coaching', tags: [['amenity', 'school'], ['amenity', 'college'], ['amenity', 'training'], ['amenity', 'language_school']],
    phrases: ['school', 'college', 'coaching', 'tuition', 'classes'] },
  { id: 'park', label: 'Parks', tags: [['leisure', 'park'], ['leisure', 'garden'], ['leisure', 'playground']],
    phrases: ['park', 'garden', 'playground', 'place to walk', 'take the kids'] },
];

export const categoryById = (id: string): Category | undefined => CATEGORIES.find((category) => category.id === id);
