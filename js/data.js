/* Menu data. Prices are in pesos, per size. */
const SIZES = {
  classic: { M: 100, L: 120 },
  premium: { M: 150, L: 170 }
};

const PRODUCTS = [
  { id: "mango-fruit", name: "Mango Fruit Shake", cat: "classic",
    desc: "Sun-ripened Philippine mangoes blended into a rich tropical classic." },
  { id: "strawberry-fruit", name: "Strawberry Fruit Shake", cat: "classic",
    desc: "Fresh, sweet strawberries blended with chilled milk into a bright, fruity classic." },
  { id: "buko-fruit", name: "Buko Fruit Shake", cat: "classic",
    desc: "Tender young coconut meat and fresh buko juice blended with creamy milk." },
  { id: "melon-fruit", name: "Melon Fruit Shake", cat: "classic",
    desc: "Crisp, chilled cantaloupe blended into a light, refreshing summer treat." },
  { id: "avocado-fruit", name: "Avocado Fruit Shake", cat: "classic",
    desc: "Thick, creamy ripe avocado blended with rich milk for a smooth, indulgent sip." },
  { id: "graham", name: "Graham Shake", cat: "classic",
    desc: "Rich cream and sweet milk layered with crushed honey graham crackers." },
  { id: "guyabano", name: "Guyabano Fruit Shake", cat: "classic",
    desc: "Sweet and tangy fresh guyabano blended with chilled milk for a bright refresh." },
  { id: "cookies-cream", name: "Cookies n\u2019 Cream Shake", cat: "classic",
    desc: "Crunchy chocolate sandwich cookies crushed into rich, velvety vanilla cream." },
  { id: "cheese", name: "Cheese Shake", cat: "classic",
    desc: "Creamy, savory-sweet cheddar blended with chilled milk into a nostalgic favorite." },
  { id: "mango-overload", name: "Mango Overload Shake", cat: "premium",
    desc: "Creamy mango shake topped with boba, cheesecake foam, graham, and cheese." },
  { id: "mango-premium", name: "Mango Premium Shake", cat: "premium",
    desc: "Rich mango blend topped with chewy boba and creamy cheesecake foam." },
  { id: "corn", name: "Corn Shake", cat: "classic",
    desc: "Sweet golden corn kernels blended with creamy milk for a smooth, comforting sip." },
  { id: "chocolate", name: "Chocolate Shake", cat: "classic",
    desc: "Rich, velvety cocoa blended with creamy milk for a smooth everyday treat." },
  { id: "strawberry-premium", name: "Strawberry Premium Shake", cat: "premium",
    desc: "Sweet strawberry blend topped with chewy boba and cheesecake foam." },
  { id: "avocado-premium", name: "Avocado Premium Shake", cat: "premium",
    desc: "Creamy avocado blend topped with chewy boba and cheesecake foam." }
].map(p => ({ ...p, img: `assets/images/products/${p.id}.jpg`, prices: SIZES[p.cat] }));

const BEST_SELLERS = ["graham", "mango-premium", "melon-fruit"];
