/** Articles added after the first batch; merged into the post table by BlogPost.tsx. */
export interface BlogBody { title: string; content: string; date: string; category: string }

export const EXTRA_POSTS: Record<string, BlogBody> = {
  'lire-liste-ingredients': {
    title: 'Lire une liste d’ingrédients en 30 secondes',
    date: '14 novembre 2026',
    category: 'Guide',
    content: `
      <p>La liste d'ingrédients est la partie la plus honnête d'un emballage : l'avant vante, l'arrière informe. Voici quatre points à regarder, dans l'ordre.</p>

      <h2>1. L'ordre compte</h2>
      <p>Les ingrédients sont classés par quantité décroissante au moment de la fabrication. Si le sucre ou l'huile figure parmi les trois premiers, c'est un produit qui en contient beaucoup, quelle que soit l'image sur la face avant.</p>

      <h2>2. La longueur est un indice, pas un verdict</h2>
      <p>Une liste courte avec des mots que vous utilisez en cuisine (farine, lait, sel) est en général bon signe. Une liste longue pleine de noms de laboratoire signale souvent un produit ultra-transformé. Mais une longue liste peut aussi être une recette riche en légumes : lisez avant de conclure.</p>

      <h2>3. Les allergènes sont mis en évidence</h2>
      <p>En Europe, les 14 allergènes à déclaration obligatoire (gluten, lait, œufs, arachides, fruits à coque, soja, poisson, crustacés, etc.) doivent ressortir dans la liste, par exemple en gras. Si vous êtes allergique, <strong>l'absence d'information n'est pas une garantie</strong> : une mention « peut contenir des traces » mérite aussi votre attention.</p>

      <h2>4. Les additifs se repèrent par leur code</h2>
      <p>Un code en « E » suivi de chiffres (E330, E407…) désigne un additif autorisé. Beaucoup sont anodins (acide citrique, vitamine C) ; quelques-uns méritent plus d'attention. Notre <a href="/blog/comprendre-additifs-alimentaires">guide des additifs</a> vous aide à les trier.</p>

      <h2>Et ensuite ?</h2>
      <p>Comparez toujours <strong>au 100 g</strong> : c'est la seule base commune entre deux produits de taille différente. Avec Mieux, scannez le code-barres et voyez la composition, les additifs expliqués et des alternatives de la même catégorie. Si une donnée manque dans Open Food Facts, nous l'indiquons au lieu de l'inventer.</p>
`,
  },
  'prix-au-kilo-comparer': {
    title: 'Prix au kilo : le réflexe qui change le ticket de caisse',
    date: '18 novembre 2026',
    category: 'Budget',
    content: `
      <p>Deux paquets de pâtes, l'un à 1,20 €, l'autre à 1,80 € : le moins cher gagne ? Pas forcément. Si le premier pèse 500 g et le second 1 kg, c'est l'inverse. Le réflexe qui compte : <strong>regarder le prix au kilo ou au litre</strong>.</p>

      <h2>Où le trouver</h2>
      <p>En France, les magasins doivent afficher le prix à l'unité de mesure (€/kg ou €/L) à côté du prix de vente, sur l'étiquette en rayon. Il est en général écrit en plus petit : c'est celui-là qu'il faut lire.</p>

      <h2>Les pièges classiques</h2>
      <ul>
        <li><strong>Les formats « familiaux »</strong> ne sont pas toujours moins chers au kilo que les petits formats. Vérifiez.</li>
        <li><strong>Les promotions</strong> (« 2 pour le prix de 1,5 ») s'évaluent aussi au kilo, sur la quantité totale.</li>
        <li><strong>La réduction de contenu à prix égal</strong> (parfois appelée shrinkflation) : le paquet est identique, mais contient moins. Le prix au kilo le révèle tout de suite.</li>
        <li><strong>Les unités différentes</strong> : poids égoutté ou poids net, litre ou kilo. Comparez des choses comparables.</li>
      </ul>

      <h2>Un budget serré ? Trois habitudes simples</h2>
      <ol>
        <li>Comparez au kilo dans la même catégorie, pas entre catégories.</li>
        <li>Testez une marque de distributeur : elle est souvent moins chère pour une composition proche, à vérifier sur la liste d'ingrédients.</li>
        <li>Gardez vos tickets : le prix payé est la seule donnée de prix vraiment fiable.</li>
      </ol>

      <p>Mieux affiche le prix au 100 g quand il est connu (Open Prices ou vos propres tickets) et ne l'invente jamais. Pour aller plus loin, lisez <a href="/blog/manger-mieux-budget">Comment manger mieux avec un petit budget</a>.</p>
`,
  },
  'sucres-caches-noms-etiquette': {
    title: 'Sucres cachés : les noms à repérer sur l’étiquette',
    date: '22 novembre 2026',
    category: 'Nutrition',
    content: `
      <p>On cherche « sucre » dans la liste, on ne le trouve pas, et pourtant le produit est sucré. C'est que le sucre a de nombreux noms. Les connaître aide à ne pas se faire surprendre.</p>

      <h2>Les noms à reconnaître</h2>
      <ul>
        <li><strong>Mots en « -ose » :</strong> glucose, fructose, saccharose, dextrose, maltose, lactose.</li>
        <li><strong>Sirops :</strong> sirop de glucose, sirop de glucose-fructose, sirop d'agave, sirop d'érable, sirop de maïs.</li>
        <li><strong>Autres :</strong> maltodextrine, miel, jus de fruits concentré, mélasse, sucre de canne, sucre de coco.</li>
      </ul>
      <p>« Naturel » ne veut pas dire « sans impact » : pour l'organisme, un excès de sucres ajoutés reste un excès, qu'il vienne du miel, de l'agave ou du sucre blanc.</p>

      <h2>Combien est-ce trop ?</h2>
      <p>L'Organisation mondiale de la santé recommande que les sucres libres représentent <strong>moins de 10 %</strong> de l'apport énergétique quotidien, et idéalement moins de 5 %. Les sucres libres incluent les sucres ajoutés, ainsi que ceux des miels, sirops et jus de fruits.</p>

      <h2>Comment lire le tableau nutritionnel</h2>
      <p>Regardez la ligne « dont sucres » <strong>pour 100 g</strong>. Elle comprend les sucres naturellement présents (par exemple le lactose du lait) comme les sucres ajoutés : seule la liste d'ingrédients permet de distinguer les deux. Si un sucre figure en début de liste, il y en a beaucoup.</p>

      <h2>Où ils se cachent</h2>
      <p>Sauces tomate, plats préparés, céréales « santé », yaourts aux fruits, boissons végétales aromatisées, pain de mie. Comparer deux produits de la même catégorie au 100 g est le moyen le plus rapide de choisir.</p>

      <p>C'est ce que fait Mieux au scan : valeurs pour 100 g, et une donnée manquante reste « inconnue », jamais comptée comme zéro. Voir aussi <a href="/blog/nutri-score-explique">le Nutri-Score expliqué</a>.</p>
`,
  },
  'labels-bio-label-rouge-aop': {
    title: 'Bio, Label Rouge, AOP : que garantissent vraiment les labels ?',
    date: '26 novembre 2026',
    category: 'Décryptage',
    content: `
      <p>Sur un emballage, les logos rassurent. Mais chacun garantit une chose précise, et aucun ne dit à lui seul si un produit est bon pour la santé.</p>

      <h2>Bio (logo AB et feuille européenne)</h2>
      <p>Il garantit un <strong>mode de production</strong> : cahier des charges européen avec limitation des pesticides de synthèse, des engrais chimiques et d'une partie des additifs autorisés. Il ne garantit pas une valeur nutritionnelle : un biscuit bio reste un biscuit sucré.</p>

      <h2>Label Rouge</h2>
      <p>Label officiel français qui signale une <strong>qualité supérieure</strong> par rapport à un produit courant du même type, vérifiée par un organisme de contrôle indépendant sur la base d'un cahier des charges (conditions d'élevage, goût, etc.).</p>

      <h2>AOP et IGP</h2>
      <p>Ces signes protègent une <strong>origine géographique</strong> et un savoir-faire. L'AOP (appellation d'origine protégée) exige que toutes les étapes se déroulent dans une zone définie ; l'IGP (indication géographique protégée) est un peu moins stricte. Ils ne disent rien du sucre, du sel ou des graisses.</p>

      <h2>Ce qui n'est pas un label</h2>
      <ul>
        <li><strong>Le Nutri-Score</strong> est un étiquetage nutritionnel, pas un label de qualité : il compare des produits sur leur composition nutritionnelle (<a href="/blog/nutri-score-explique">voir l'explication</a>).</li>
        <li><strong>« Naturel », « artisanal », « de nos régions »</strong> sont souvent des allégations de marque, sans cahier des charges officiel.</li>
      </ul>

      <h2>Comment s'en servir</h2>
      <p>Utilisez les labels pour ce qu'ils garantissent (production, origine), puis lisez la composition pour la santé et le prix au 100 g pour le budget. Un produit peut cumuler un bon label et une mauvaise note nutritionnelle, et inversement.</p>
`,
  },

  'gouter-enfants-choisir': {
    title: 'Le goûter des enfants : quoi choisir au rayon',
    date: '16 décembre 2026',
    category: 'Famille',
    content: `
      <p>Biscuits, céréales, compotes, yaourts : le rayon goûter est celui où les emballages parlent le plus fort. Voici comment trier en quelques secondes, sans culpabiliser et sans passer une heure au supermarché.</p>

      <h2>1. Regardez les sucres, au 100 g</h2>
      <p>Deux paquets de tailles différentes ne se comparent qu'au 100 g. Sur le tableau nutritionnel, la ligne « dont sucres » dit combien de sucre contient le produit, qu'il vienne du lait, des fruits ou du sucre ajouté. Entre deux céréales ou deux biscuits qui se ressemblent, prenez celui qui en contient le moins.</p>

      <h2>2. Le plus simple est souvent le meilleur</h2>
      <p>Un yaourt nature auquel on ajoute un fruit ou un peu de confiture contient en général moins de sucre qu'un yaourt aromatisé. Une compote « sans sucres ajoutés » se compare à une compote classique sur la ligne des sucres, pas sur le mot de l'étiquette. Les produits courts, avec des ingrédients que l'on reconnaît, sont de bons points de départ.</p>

      <h2>3. Méfiez-vous des promesses sur l'avant du paquet</h2>
      <p>« Source de vitamines », « avec des céréales complètes », « 0 % de colorants » : ces mentions décrivent un détail, pas le produit entier. Retournez le paquet et lisez le tableau et la liste d'ingrédients. Notre guide pour <a href="/blog/lire-liste-ingredients">lire une liste d'ingrédients en 30 secondes</a> donne les quatre points à regarder.</p>

      <h2>4. Comparez les prix aussi</h2>
      <p>Le rayon enfants est souvent plus cher au kilo, parce que le paquet est petit ou la mascotte coûte cher. Regardez le prix au kilo et testez la version de la même catégorie : un produit plus simple peut être aussi bon pour moins cher. Pour aller plus loin : <a href="/blog/prix-au-kilo-comparer">le prix au kilo, le réflexe qui change le ticket de caisse</a>.</p>

`,
  },
  'marque-distributeur-ou-grande-marque': {
    title: 'Marque distributeur ou grande marque : comparer sans a priori',
    date: '15 décembre 2026',
    category: 'Budget',
    content: `
      <p>« Pas cher, donc pas bon » ou « cher, donc meilleur » : deux idées reçues qui coûtent de l'argent. Au rayon, le prix ne dit presque rien de la qualité d'un produit. Voici comment le vérifier vous-même.</p>

      <h2>Ce que le prix ne dit pas</h2>
      <p>Le prix d'un produit paie sa fabrication, mais aussi la publicité, l'emballage, la distribution et la marge du magasin. Une grande marque et une marque distributeur peuvent avoir des compositions très proches, ou très différentes : il n'y a pas de règle. La seule façon de le savoir est de comparer les étiquettes.</p>

      <h2>Les trois lignes à comparer</h2>
      <ul>
        <li><strong>La liste d'ingrédients :</strong> plus courte et plus lisible est en général préférable.</li>
        <li><strong>Le tableau nutritionnel, au 100 g :</strong> sucres, graisses saturées, sel.</li>
        <li><strong>Le prix au kilo ou au litre :</strong> pas le prix du paquet.</li>
      </ul>
      <p>Il arrive qu'un produit moins cher soit mieux noté que le produit habituel. Il arrive aussi l'inverse : c'est pour cela qu'il faut regarder au cas par cas, sans préjugé dans un sens ou dans l'autre.</p>

      <h2>Garder ce qui vaut son prix</h2>
      <p>Comparer ne veut pas dire tout remplacer. Si une marque vous plaît et que son étiquette est bonne, gardez-la. Si un équivalent du même rayon est mieux noté et moins cher, vous le saurez avant de payer, et c'est cela qui compte.</p>

`,
  },
  'promotions-prix-habituel': {
    title: 'Promotions : comment ne pas se faire piéger',
    date: '12 décembre 2026',
    category: 'Budget',
    content: `
      <p>Un prix barré, un « lot de 3 », un « -30 % » : une promotion attire l'œil, mais elle n'est pas toujours une bonne affaire. Quatre réflexes pour savoir si c'est le cas.</p>

      <h2>1. Comparez le prix habituel</h2>
      <p>Une promotion est une réduction sur un prix normal. Si vous ne connaissez pas le prix habituel, vous ne pouvez pas savoir si la réduction est réelle. C'est la base de toute comparaison honnête : on compare des prix normaux, pas des prix promotionnels.</p>

      <h2>2. Regardez le prix au kilo de la promotion</h2>
      <p>Un lot ou un format plus gros n'est pas forcément moins cher au kilo. Calculez le prix au kilo (ou lisez-le sur l'étiquette du rayon) et comparez avec le format habituel et avec le produit voisin.</p>

      <h2>3. N'achetez pas plus que vous n'allez consommer</h2>
      <p>Un produit en promotion que l'on jette n'a rien fait économiser. Pour les produits frais, regardez la date limite avant de prendre un lot.</p>

      <h2>4. Une promotion ne change pas la composition</h2>
      <p>Un produit médiocre à moitié prix reste un produit médiocre. Regardez sa composition comme d'habitude : la <a href="/blog/lire-liste-ingredients">liste d'ingrédients</a> et le tableau nutritionnel au 100 g.</p>

`,
  },
  'allergies-famille-etiquettes': {
    title: 'Allergies à la maison : lire les étiquettes sans se tromper',
    date: '10 décembre 2026',
    category: 'Santé',
    content: `
      <p>Quand quelqu'un à la maison est allergique, lire l'étiquette n'est pas un détail : c'est une habitude à garder à chaque achat. Voici ce qu'il faut savoir.</p>

      <h2>Les 14 allergènes à déclaration obligatoire</h2>
      <p>En Europe, 14 allergènes doivent être signalés dans la liste d'ingrédients, par exemple en gras : céréales contenant du gluten, crustacés, œufs, poisson, arachides, soja, lait, fruits à coque, céleri, moutarde, graines de sésame, sulfites, lupin et mollusques.</p>

      <h2>« Peut contenir des traces »</h2>
      <p>Cette mention indique un risque de contamination à l'usine. Elle est volontaire : son absence ne garantit pas qu'il n'y a aucun risque. Si l'allergie est sévère, demandez conseil à votre médecin ou allergologue sur la conduite à tenir.</p>

      <h2>Relire à chaque achat</h2>
      <p>Les recettes changent, et deux versions d'un même produit peuvent différer d'un lot ou d'un format à l'autre. Relire l'étiquette à chaque fois est le seul moyen sûr.</p>

      <h2>Les produits sans emballage</h2>
      <p>Pain, viennoiseries, plats à emporter : les informations sur les allergènes doivent être disponibles auprès du vendeur. Demandez-les, ne les devinez pas.</p>

`,
  },
};
