import { useLocation, Link } from 'react-router-dom';
import { NavBar, Screen, Card, LargeTitle } from '../ui';
import { useState } from 'react';
import { usePageMeta } from '../pageMeta';
import { clarityChoice, setClarity } from '../clarity';

function ClarityOptOut() {
  const [on, setOn] = useState(clarityChoice() === 'yes');
  return <button type="button" className="btn" style={{ minHeight: 44, marginTop: 6 }} onClick={() => { setClarity(!on); setOn(!on); }}>{on ? 'Refuser l\'enregistrement' : 'Autoriser l\'enregistrement'}</button>;
}

const CONTACT = 'bonjourmieuxmanger@gmail.com';

const pages: Record<string, { title: string; body: JSX.Element }> = {
  confidentialite: {
    title: 'Politique de confidentialité',
    body: (
      <>
        <p>Dernière mise à jour : 25 décembre 2026.</p>
        <h2>En bref</h2>
        <ul>
          <li>Pas de compte, pas de mot de passe. Un e-mail est possible, jamais obligatoire.</li>
          <li>Votre profil, vos tickets et votre domicile restent sur votre appareil. Votre régime et vos allergies sont aussi enregistrés sur notre serveur, sous un identifiant de session aléatoire.</li>
          <li>Nous recevons les codes-barres que vous consultez, sous un identifiant de session aléatoire.</li>
          <li>Aucune publicité, aucun profilage, aucune vente de données.</li>
          <li>Vous pouvez tout exporter ou supprimer dans Profil, et nous écrire pour le reste.</li>
        </ul>
        <h2>Qui est responsable</h2>
        <p>Mieux, service édité à titre personnel (voir les mentions légales). Contact : <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
        <h2>Ce qui reste sur votre appareil</h2>
        <p>Votre profil (régime, allergies, préférences), vos scans, votre liste, vos tickets et votre domicile sont stockés dans le navigateur ou l'application. « Tout supprimer » dans Profil les efface.</p>
        <h2>Ce qui est envoyé à nos serveurs, et pourquoi</h2>
        <ul>
          <li><strong>Identifiant de session anonyme</strong> (aléatoire, lié à aucune identité) : pour faire fonctionner le service et votre historique.</li>
          <li><strong>Codes-barres consultés</strong> : pour retrouver le produit, ses alternatives et ses prix. Les produits scannés sont enregistrés sur notre serveur sous votre identifiant de session, pour votre historique.</li>
          <li><strong>Nombre de scans</strong> : copié chez Supabase sous une empreinte chiffrée (hachage salé) de l'identifiant, sans l'identifiant lui-même ni les produits.</li>
          <li><strong>Régime et allergies</strong> : enregistrés sous votre identifiant de session, pour vérifier la compatibilité des produits et filtrer les alternatives.</li>
          <li><strong>Position approximative</strong> : seulement si vous la partagez, pour classer les magasins par distance. Non enregistrée.</li>
          <li><strong>Visites et erreurs</strong> : un compteur de visites anonyme (cookie, voir ci-dessous) et les erreurs techniques de l'application.</li>
          <li><strong>Messages « Donner mon avis »</strong> : le texte, le sujet, la page et, sur une fiche, le code-barres. Aucun identifiant ni adresse n'y est joint. Conservés tant qu'ils servent à améliorer Mieux.</li>
          <li><strong>Enregistrement de session (Microsoft Clarity)</strong>, seulement avec votre accord : clics, défilements et écrans vus, pour repérer ce qui est difficile à utiliser. Le texte saisi est masqué, aucun cookie de suivi n'est déposé et chaque visite est enregistrée séparément. Microsoft agit comme sous-traitant et conserve ces données 13 mois au plus. Vous pouvez changer d'avis à tout moment : <ClarityOptOut /></li>
          <li><strong>Adresse e-mail</strong>, si vous la laissez (facultatif, proposé après 40 produits scannés ou à tout moment dans Profil) : uniquement pour vous écrire quand Mieux évolue. Conservée jusqu'à votre désinscription (écrivez-nous), copiée chez Supabase, partagée avec personne d'autre.</li>
          <li><strong>Adresse IP</strong> : traitée par nos hébergeurs et utilisée pour limiter les abus.</li>
        </ul>
        <h2>Bases légales</h2>
        <p>Le service que vous demandez (codes-barres, alternatives, historique). Notre intérêt légitime (sécurité, limitation des abus, mesure d'audience anonyme). Votre consentement (enregistrement de session, e-mail), que vous pouvez retirer à tout moment.</p>
        <h2>Services tiers et hébergement</h2>
        <p>Open Food Facts et Open Prices (données produits et prix), OpenStreetMap / Nominatim et l'API Adresse (data.gouv.fr) pour situer une adresse ou un magasin, Supabase (adresses e-mail de la liste de nouveautés et comptes de scans), des services de recherche et d'IA pour estimer un prix en ligne (seul le nom du produit leur est transmis, jamais votre profil), Vercel (site) et Fly.io (serveur) comme hébergeurs. Certains de ces prestataires sont établis hors de l'Union européenne ; vos données peuvent donc y être traitées.</p>
        <h2>Cookies</h2>
        <p>Mieux dépose un seul cookie, « mx_vid » : un identifiant aléatoire de première partie, conservé 13 mois, qui sert uniquement à compter les visiteurs distincts (mesure d'audience anonyme, exemptée de consentement par la CNIL). Il n'est lié à aucune identité, n'est partagé avec personne et n'est jamais utilisé pour la publicité ni le profilage. Pour ne pas être compté : « Ne pas me compter » dans Profil, ou le signal Do Not Track / GPC de votre navigateur. « Tout supprimer » efface aussi ce cookie. Le stockage local sert au fonctionnement (profil, cache, langue).</p>
        <h2>Enfants</h2>
        <p>Mieux ne s'adresse pas aux enfants de moins de 15 ans et ne collecte pas sciemment leurs données.</p>
        <h2>Vos droits</h2>
        <p>Vous pouvez accéder à vos données, les corriger, les effacer, vous opposer à leur traitement, en demander la limitation ou la portabilité, et retirer votre consentement. Exporter ou supprimer ce qui est sur votre appareil se fait dans Profil. Pour les données de notre serveur, écrivez à <a href={`mailto:${CONTACT}`}>{CONTACT}</a> ; nous répondons sous un mois. Vous pouvez aussi saisir la CNIL (cnil.fr).</p>
        <h2>Modifications</h2>
        <p>Si cette politique change de façon importante, la date ci-dessus est mise à jour et, si nous avons votre e-mail, nous vous prévenons.</p>
      </>
    ),
  },
  cgu: {
    title: 'Conditions d\'utilisation',
    body: (
      <>
        <p>Dernière mise à jour : 25 décembre 2026. En utilisant Mieux, vous acceptez ces conditions.</p>
        <h2>En bref</h2>
        <ul>
          <li>Mieux aide à comparer des produits ; ce n'est pas un avis médical.</li>
          <li>En cas d'allergie, lisez toujours l'étiquette.</li>
          <li>Les prix sont indicatifs.</li>
          <li>Le service est gratuit et fourni tel quel.</li>
        </ul>
        <h2>Un outil d'aide, pas un avis médical</h2>
        <p>Mieux compare des produits à partir de données publiques. Les notes et alternatives sont indicatives et ne remplacent ni un professionnel de santé ni la lecture de l'étiquette. En cas d'allergie, vérifiez toujours l'emballage : une donnée manquante ou erronée est possible, et « inconnu » ne signifie pas « sans danger ».</p>
        <h2>Données et prix</h2>
        <p>Les informations viennent d'Open Food Facts, d'Open Prices et de contributeurs, et peuvent être incomplètes ou périmées. Les prix sont donnés à titre indicatif et ne constituent pas une offre ; les stocks ne sont pas garantis. Les marques citées appartiennent à leurs propriétaires ; Mieux n'est affilié à aucune.</p>
        <h2>Utilisation du service</h2>
        <p>Mieux est gratuit et ne demande pas de compte. Vous l'utilisez pour un usage personnel et vous vous engagez à ne pas :</p>
        <ul>
          <li>l'utiliser de façon abusive (extraction massive, automatisation, contournement des limites) ;</li>
          <li>chercher à perturber ou à attaquer le service ;</li>
          <li>envoyer par les formulaires un contenu illicite ou portant atteinte à autrui.</li>
        </ul>
        <p>Nous pouvons limiter ou bloquer un accès abusif.</p>
        <h2>Propriété intellectuelle</h2>
        <p>Le nom, le logo, le design, les textes et le code de Mieux sont protégés. Les données issues d'Open Food Facts, d'Open Prices et d'OpenStreetMap restent sous leurs licences ouvertes (voir les mentions légales). Les messages que vous nous envoyez nous autorisent à les utiliser pour améliorer Mieux.</p>
        <h2>Disponibilité et évolution</h2>
        <p>Le service est fourni « tel quel », sans garantie de disponibilité ni d'exactitude. Nous pouvons le modifier ou l'interrompre, et mettre à jour ces conditions ; la date ci-dessus indique la dernière version. Continuer à utiliser Mieux après une modification vaut acceptation.</p>
        <h2>Responsabilité</h2>
        <p>Dans la limite permise par la loi, Mieux ne répond pas des décisions prises à partir de ses informations. Les droits impératifs des consommateurs ne sont pas modifiés.</p>
        <h2>Droit applicable et contact</h2>
        <p>Droit français. Pour toute question ou réclamation : <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. Le consommateur peut aussi recourir gratuitement à un médiateur de la consommation ou aux tribunaux compétents.</p>
        <p><Link to="/confidentialite">Confidentialité</Link> · <Link to="/mentions-legales">Mentions légales</Link></p>
      </>
    ),
  },
  'mentions-legales': {
    title: 'Mentions légales',
    body: (
      <>
        <p><strong>Éditeur :</strong> Mieux, service édité à titre personnel et non professionnel. Contact : <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
        <p><strong>Hébergement :</strong> site : Vercel Inc. (vercel.com) ; serveur : Fly.io, Inc. (fly.io).</p>
        <h2>Sources et licences</h2>
        <p>Les données produits viennent d'<a href="https://world.openfoodfacts.org">Open Food Facts</a> (base ouverte sous licence ODbL ; contenu des fiches sous licence CC BY-SA ; photos sous CC BY-SA). Les prix communautaires viennent d'<a href="https://prices.openfoodfacts.org">Open Prices</a> (ODbL). Les cartes et distances utilisent © les contributeurs d'<a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (ODbL). Mieux n'est ni affilié ni approuvé par ces projets.</p>
        <p>© {new Date().getFullYear()} Mieux. Tous droits réservés. Le nom, le logo, le design, les textes et le code de Mieux sont protégés par le droit d'auteur ; toute reproduction sans autorisation est interdite, hors données issues des licences ouvertes ci-dessus.</p>
        <p><Link to="/confidentialite">Confidentialité</Link> · <Link to="/cgu">Conditions</Link></p>
      </>
    ),
  },
};

export default function Legal() {
  const page = useLocation().pathname.replace(/^\//, '');
  const p = pages[page] || pages['mentions-legales'];
  usePageMeta(`${p.title} · Mieux`);
  return (
    <Screen>
      <NavBar title={p.title} />
      <LargeTitle>{p.title}</LargeTitle>
      <Card><div className="blog-body">{p.body}</div></Card>
    </Screen>
  );
}
