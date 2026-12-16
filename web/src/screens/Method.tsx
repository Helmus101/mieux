import { Link } from 'react-router-dom';
import { Collapsible, NavBar, Screen } from '../ui';
import { useNav } from '../nav';
import { usePageMeta } from '../pageMeta';

const CONTACT = 'bonjourmieuxmanger@gmail.com';

/** One stacked bar for the three ranking weights (price, nutrition, nutrition per euro). */
function Weights({ name, v }: { name: string; v: [number, number, number] }) {
  return (
    <div className="mt-w">
      <div className="mt-w-h"><b>{name}</b><span>{v[0]} · {v[1]} · {v[2]} %</span></div>
      <div className="mt-bar" role="img" aria-label={`${name} : prix ${v[0]} %, nutrition ${v[1]} %, nutrition par euro ${v[2]} %`}>
        <i style={{ width: v[0] + '%' }} /><i style={{ width: v[1] + '%' }} /><i style={{ width: v[2] + '%' }} />
      </div>
    </div>
  );
}

/** Everything behind the scores and the ranking, short first, detail one tap deeper. */
export default function Method() {
  const { back } = useNav();
  usePageMeta('Transparence · Mieux', 'Comment Mieux calcule ses notes, ses prix et ses classements.');
  return (
    <Screen>
      <NavBar onBack={back} title="Transparence" />
      <header className="mt-head">
        <h1>Comment Mieux calcule</h1>
        <p>Les notes, les prix et les classements, sans boîte noire. Mis à jour le 16 décembre 2026.</p>
      </header>

      <div className="mt-tiles">
        <div><b>Qualité</b><span>Sur 100. Le produit, jamais votre budget.</span></div>
        <div><b>Valeur</b><span>Sur 100. Qualité et prix au kilo, ensemble.</span></div>
        <div><b>Alternatives</b><span>Même type, vraie enseigne, prix relevé.</span></div>
        <div><b>IA</b><span>Jamais pour noter. Seulement pour chercher un prix.</span></div>
      </div>

      <div className="mt-list">
        <Collapsible title="D'où viennent les données">
          <ul>
            <li><strong>Produits :</strong> Open Food Facts, une base ouverte tenue par des volontaires. Elle peut être incomplète ou fausse.</li>
            <li><strong>Prix :</strong> Open Prices, relevés en magasin et datés. Mieux garde le prix normal : une promotion n'est jamais le prix du produit.</li>
            <li><strong>Estimation web :</strong> sans prix relevé, une recherche par IA peut en trouver un. Il est marqué « estimation web » et peut se tromper.</li>
          </ul>
        </Collapsible>
        <Collapsible title="La note Qualité">
          <ul>
            <li>Graisses, sucres, sel, énergie, protéines, fibres, additifs et ingrédients. Les poids dépendent du type de produit.</li>
            <li>Seuils du Nutri-Score 2023. Les additifs retirent des points selon leur risque, plus sévèrement par défaut.</li>
            <li>Une donnée manquante ne compte jamais comme zéro. Un gros point faible, comme trop de sel, est signalé à part.</li>
          </ul>
        </Collapsible>
        <Collapsible title="La note Valeur">
          <ul>
            <li>Qualité et prix au kilo (ou au litre) comparés aux produits du même type.</li>
            <li>Moyenne géométrique : il faut être bien noté <em>et</em> peu cher. Bon marché mais médiocre, ou excellent mais très cher, reste bas.</li>
            <li>Sous une qualité de 65, la note est réduite pour qu'un produit médiocre ne passe pas pour une bonne affaire.</li>
            <li>Sans prix connu, pas de note Valeur : seulement une fourchette de prix du type, marquée comme estimation.</li>
          </ul>
        </Collapsible>
        <Collapsible title="Comment une alternative est choisie">
          <p>Quatre filtres, dans cet ordre. Un seul raté et elle est écartée, quelle que soit sa note.</p>
          <ol className="mt-steps">
            <li><b>Même type</b><span>Même catégorie, même forme, même usage.</span></li>
            <li><b>Vendue en France</b><span>Une disponibilité inconnue ne compte pas.</span></li>
            <li><b>Dans une vraie enseigne</b><span>L'une des vôtres si vous en avez choisi.</span></li>
            <li><b>Prix réellement relevé</b><span>Pour ce produit exact.</span></li>
          </ol>
          <p>Comparaison pour 100 g ou 100 ml. Un produit contenant l'un de vos allergènes n'est jamais proposé.</p>
        </Collapsible>
        <Collapsible title="Comment elles sont classées">
          <p>Chaque onglet pèse trois critères : le prix, la nutrition et la nutrition par euro.</p>
          <Weights name="Petit budget" v={[70, 25, 5]} />
          <Weights name="Équilibré" v={[35, 50, 15]} />
          <Weights name="Nutrition" v={[5, 90, 5]} />
          <div className="mt-legend"><span><i className="a" />Prix</span><span><i className="b" />Nutrition</span><span><i className="c" />Par euro</span></div>
        </Collapsible>
        <Collapsible title="Le rôle de l'IA">
          <p>Les notes viennent de règles fixes, les mêmes pour tous. L'IA ne fait que deux choses : chercher un prix sur le web, et reformuler les phrases qui expliquent une note. Une phrase avec un chiffre inconnu ou une affirmation de santé est rejetée et remplacée par un texte fixe.</p>
        </Collapsible>
        <Collapsible title="Ce que Mieux ne fait pas">
          <ul>
            <li><strong>Pas de commerces indépendants :</strong> marchés, boulangeries, épiceries de quartier. « Bon rapport qualité-prix » veut dire « dans ces enseignes ».</li>
            <li><strong>Les petites marques ont moins de données.</strong> Pas de prix ou de note Valeur ne dit rien de leur qualité.</li>
            <li>Les prix peuvent différer de ceux de votre magasin et dater de semaines. France seulement.</li>
            <li>Pas un avis médical. Pour une allergie, lisez l'emballage : « inconnu » ne veut pas dire « sans danger ».</li>
            <li>Mieux n'est affilié à aucune marque ni enseigne, et aucun classement n'est payant.</li>
          </ul>
        </Collapsible>
      </div>

      <section className="mt-foot">
        <h2>Une erreur ?</h2>
        <p>Utilisez « Un prix faux ou un souci sur ce produit ? » sur une fiche, « Donner mon avis » dans Profil, ou écrivez à <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. Les données des bases ouvertes se corrigent à la source, sur Open Food Facts ou Open Prices.</p>
        <p><Link to="/confidentialite">Confidentialité</Link> · <Link to="/cgu">Conditions</Link></p>
      </section>
    </Screen>
  );
}
