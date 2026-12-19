// Long-form/help pages, dynamically imported by app.js on those routes
// only (Round 9 split: keeps them off the homepage path). Round 24:
// every user-facing string lives in the lazy catalogue
// lib/i18n-longform.js (imported below, registers on import), so this
// module and its catalogue load only with a long-form route and cost
// the homepage nothing. English is the only complete locale; see the
// catalogue header for scope. Helpers mirror pages.js.
import {el} from './ui.js';
import {t} from './lib/i18n.js';
import './lib/i18n-longform.js'; // lazy catalogue; registers on import

const section=(title,...kids)=>el('section',{class:'page-section'},el('h2',{},title),...kids);
const para=text=>el('p',{},text);
const list=items=>el('ul',{},items.map(i=>el('li',{},i)));
const link=(href,text)=>el('a',{href},text);
const toolLink=(id,name)=>link(`#/tool/${id}`,`${id} ${name}`);
// Whole-sentence keys with named link placeholders: a future locale can
// reorder the sentence around its links instead of inheriting English
// fragment order. Sentinels survive t() interpolation and split back
// out into text/link children; el() flattens the returned array.
const rich=(key,nodes)=>{
  const params={};
  for(const name of Object.keys(nodes))params[name]='\u0001'+name+'\u0002';
  return t(key,params).split(/(\u0001\w+\u0002)/)
    .map(part=>part.startsWith('\u0001')?nodes[part.slice(1,-1)]:part)
    .filter(part=>part!=='');
};
// Built fresh per render (not cloned from import-time nodes) so t()
// resolves in the locale current when the page is opened. Every claim
// below mirrors the handlers: limits are per file unless a total guard
// is stated, and unsupported paths are named as such. The long-form
// version of the Help guides lives in docs/GUIDES.md.
const simplePage=build=>root=>{
  const [title,...blocks]=build();
  root.append(el('h1',{},title),...blocks);
};
export const helpPage=simplePage(()=>[t('longform.help.title'),
  section(t('longform.help.gettingStarted.heading'),list([
    rich('longform.help.gettingStarted.item1',{allTools:link('#/tools',t('longform.help.link.allTools'))}),
    t('longform.help.gettingStarted.item2'),
    rich('longform.help.gettingStarted.item3',{passport:link('#/passport',t('longform.help.link.publishingPassport'))})])),
  section(t('longform.help.limitsAndFormats.heading'),para(t('longform.help.limitsAndFormats.body'))),
  section(t('longform.help.videoLabGuide.heading'),list([
    rich('longform.help.videoLabGuide.item1',{v01:toolLink('V01',t('longform.help.tools.v01')),v02:toolLink('V02',t('longform.help.tools.v02')),v03:toolLink('V03',t('longform.help.tools.v03')),v04:toolLink('V04',t('longform.help.tools.v04'))}),
    rich('longform.help.videoLabGuide.item2',{v05:toolLink('V05',t('longform.help.tools.v05')),v06:toolLink('V06',t('longform.help.tools.v06')),v07:toolLink('V07',t('longform.help.tools.v07')),v08:toolLink('V08',t('longform.help.tools.v08'))}),
    rich('longform.help.videoLabGuide.item3',{v09:toolLink('V09',t('longform.help.tools.v09')),v11:toolLink('V11',t('longform.help.tools.v11')),v12:toolLink('V12',t('longform.help.tools.v12'))}),
    rich('longform.help.videoLabGuide.item4',{v10:toolLink('V10',t('longform.help.tools.v10'))})])),
  section(t('longform.help.imageStudioGuide.heading'),list([
    rich('longform.help.imageStudioGuide.item1',{i07:toolLink('I07',t('longform.help.tools.i07')),i06:toolLink('I06',t('longform.help.tools.i06'))}),
    rich('longform.help.imageStudioGuide.item2',{i03:toolLink('I03',t('longform.help.tools.i03')),i04:toolLink('I04',t('longform.help.tools.i04')),i02:toolLink('I02',t('longform.help.tools.i02')),i12:toolLink('I12',t('longform.help.tools.i12'))}),
    rich('longform.help.imageStudioGuide.item3',{i01:toolLink('I01',t('longform.help.tools.i01')),i15:toolLink('I15',t('longform.help.tools.i15')),i05:toolLink('I05',t('longform.help.tools.i05'))}),
    rich('longform.help.imageStudioGuide.item4',{i08:toolLink('I08',t('longform.help.tools.i08')),i09:toolLink('I09',t('longform.help.tools.i09')),i11:toolLink('I11',t('longform.help.tools.i11')),i10:toolLink('I10',t('longform.help.tools.i10')),i13:toolLink('I13',t('longform.help.tools.i13')),i14:toolLink('I14',t('longform.help.tools.i14'))})])),
  section(t('longform.help.audioLabGuide.heading'),list([
    rich('longform.help.audioLabGuide.item1',{a01:toolLink('A01',t('longform.help.tools.a01')),a02:toolLink('A02',t('longform.help.tools.a02')),a03:toolLink('A03',t('longform.help.tools.a03')),a04:toolLink('A04',t('longform.help.tools.a04')),a05:toolLink('A05',t('longform.help.tools.a05')),a06:toolLink('A06',t('longform.help.tools.a06'))}),
    rich('longform.help.audioLabGuide.item2',{a11:toolLink('A11',t('longform.help.tools.a11'))}),
    rich('longform.help.audioLabGuide.item3',{a07:toolLink('A07',t('longform.help.tools.a07')),a08:toolLink('A08',t('longform.help.tools.a08')),a09:toolLink('A09',t('longform.help.tools.a09')),a10:toolLink('A10',t('longform.help.tools.a10')),a12:toolLink('A12',t('longform.help.tools.a12'))})])),
  section(t('longform.help.captionStudioGuide.heading'),list([
    t('longform.help.captionStudioGuide.item1'),
    rich('longform.help.captionStudioGuide.item2',{c01:toolLink('C01',t('longform.help.tools.c01')),c02:toolLink('C02',t('longform.help.tools.c02')),c07:toolLink('C07',t('longform.help.tools.c07')),c05:toolLink('C05',t('longform.help.tools.c05')),c06:toolLink('C06',t('longform.help.tools.c06')),c12:toolLink('C12',t('longform.help.tools.c12'))}),
    rich('longform.help.captionStudioGuide.item3',{c03:toolLink('C03',t('longform.help.tools.c03')),c04:toolLink('C04',t('longform.help.tools.c04')),c09:toolLink('C09',t('longform.help.tools.c09')),c10:toolLink('C10',t('longform.help.tools.c10')),c11:toolLink('C11',t('longform.help.tools.c11')),c08:toolLink('C08',t('longform.help.tools.c08'))})])),
  section(t('longform.help.documentLabGuide.heading'),list([
    rich('longform.help.documentLabGuide.item1',{d01:toolLink('D01',t('longform.help.tools.d01')),d07:toolLink('D07',t('longform.help.tools.d07')),d12:toolLink('D12',t('longform.help.tools.d12'))}),
    rich('longform.help.documentLabGuide.item2',{d02:toolLink('D02',t('longform.help.tools.d02')),d03:toolLink('D03',t('longform.help.tools.d03')),d04:toolLink('D04',t('longform.help.tools.d04')),d05:toolLink('D05',t('longform.help.tools.d05'))}),
    rich('longform.help.documentLabGuide.item3',{d06:toolLink('D06',t('longform.help.tools.d06')),d08:toolLink('D08',t('longform.help.tools.d08')),d09:toolLink('D09',t('longform.help.tools.d09')),d10:toolLink('D10',t('longform.help.tools.d10')),d11:toolLink('D11',t('longform.help.tools.d11'))}),
    t('longform.help.documentLabGuide.item4')])),
  section(t('longform.help.deliveryStudioGuide.heading'),list([
    rich('longform.help.deliveryStudioGuide.item1',{e01:toolLink('E01',t('longform.help.tools.e01')),e02:toolLink('E02',t('longform.help.tools.e02'))}),
    rich('longform.help.deliveryStudioGuide.item2',{e03:toolLink('E03',t('longform.help.tools.e03')),e04:toolLink('E04',t('longform.help.tools.e04')),e05:toolLink('E05',t('longform.help.tools.e05'))}),
    rich('longform.help.deliveryStudioGuide.item3',{e06:toolLink('E06',t('longform.help.tools.e06')),e07:toolLink('E07',t('longform.help.tools.e07')),e10:toolLink('E10',t('longform.help.tools.e10')),e09:toolLink('E09',t('longform.help.tools.e09')),e11:toolLink('E11',t('longform.help.tools.e11'))}),
    rich('longform.help.deliveryStudioGuide.item4',{e08:toolLink('E08',t('longform.help.tools.e08')),e12:toolLink('E12',t('longform.help.tools.e12'))})])),
  section(t('longform.help.publishingPassportWorkflow.heading'),list([
    rich('longform.help.publishingPassportWorkflow.item1',{passport:link('#/passport',t('longform.help.link.publishingPassport'))}),
    t('longform.help.publishingPassportWorkflow.item2'),
    t('longform.help.publishingPassportWorkflow.item3'),
    rich('longform.help.publishingPassportWorkflow.item4',{projects:link('#/projects',t('longform.help.link.projectsBackups'))})])),
  section(t('longform.help.exampleWorkflows.heading'),list([
    t('longform.help.exampleWorkflows.item1'),
    t('longform.help.exampleWorkflows.item2'),
    t('longform.help.exampleWorkflows.item3')])),
  section(t('longform.help.troubleshooting.heading'),list([
    t('longform.help.troubleshooting.item1'),
    t('longform.help.troubleshooting.item2'),
    t('longform.help.troubleshooting.item3'),
    t('longform.help.troubleshooting.item4'),
    t('longform.help.troubleshooting.item5')]))]);
export const aboutPage=simplePage(()=>[t('longform.about.title'),
  para(t('longform.about.intro')),
  para(t('longform.about.intro2')),
  section(t('longform.about.principles.heading'),list([
    t('longform.about.principles.item1'),
    t('longform.about.principles.item2'),
    t('longform.about.principles.item3'),
    t('longform.about.principles.item4'),
    t('longform.about.principles.item5'),
    t('longform.about.principles.item6'),
    t('longform.about.principles.item7'),
    t('longform.about.principles.item8'),
    t('longform.about.principles.item9'),
    t('longform.about.principles.item10')])),
  section(t('longform.about.editions.heading'),para(t('longform.about.editions.body')))]);
export const privacyPage=simplePage(()=>[t('longform.privacy.title'),
  para(t('longform.privacy.intro')),
  section(t('longform.privacy.whatHappensToYourFiles.heading'),list([
    t('longform.privacy.whatHappensToYourFiles.item1'),
    t('longform.privacy.whatHappensToYourFiles.item2'),
    t('longform.privacy.whatHappensToYourFiles.item3'),
    t('longform.privacy.whatHappensToYourFiles.item4')])),
  section(t('longform.privacy.localStorage.heading'),para(t('longform.privacy.localStorage.body'))),
  section(t('longform.privacy.whatWeNeverClaim.heading'),para(t('longform.privacy.whatWeNeverClaim.body')))]);
export const termsPage=simplePage(()=>[t('longform.terms.title'),
  para(t('longform.terms.intro')),
  section(t('longform.terms.acceptableUse.heading'),list([
    t('longform.terms.acceptableUse.item1'),
    t('longform.terms.acceptableUse.item2'),
    t('longform.terms.acceptableUse.item3'),
    t('longform.terms.acceptableUse.item4')])),
  section(t('longform.terms.availability.heading'),para(t('longform.terms.availability.body')))]);
export const accessibilityPage=simplePage(()=>[t('longform.accessibility.title'),
  para(t('longform.accessibility.intro')),
  section(t('longform.accessibility.knownGaps.heading'),para(t('longform.accessibility.knownGaps.body'))),
  para(t('longform.accessibility.outro'))]);
export const openSourcePage=simplePage(()=>[t('longform.openSource.title'),
  para(t('longform.openSource.intro')),
  section(t('longform.openSource.repositoryDocuments.heading'),list([
    t('longform.openSource.repositoryDocuments.item1'),
    t('longform.openSource.repositoryDocuments.item2'),
    t('longform.openSource.repositoryDocuments.item3'),
    t('longform.openSource.repositoryDocuments.item4'),
    t('longform.openSource.repositoryDocuments.item5'),
    t('longform.openSource.repositoryDocuments.item6'),
    t('longform.openSource.repositoryDocuments.item7'),
    t('longform.openSource.repositoryDocuments.item8'),
    t('longform.openSource.repositoryDocuments.item9'),
    t('longform.openSource.repositoryDocuments.item10'),
    t('longform.openSource.repositoryDocuments.item11'),
    t('longform.openSource.repositoryDocuments.item12')])),
  section(t('longform.openSource.licenceStatus.heading'),para(t('longform.openSource.licenceStatus.body')))]);
export const changelogPage=simplePage(()=>[t('longform.changelog.title'),
  para(t('longform.changelog.intro')),
  section(t('longform.changelog.v110Unreleased.heading'),list([
    t('longform.changelog.v110Unreleased.item1'),
    t('longform.changelog.v110Unreleased.item2')])),
  section(t('longform.changelog.v100.heading'),list([
    t('longform.changelog.v100.item1'),
    t('longform.changelog.v100.item2'),
    t('longform.changelog.v100.item3')]))]);
export const roadmapPage=simplePage(()=>[t('longform.roadmap.title'),
  para(t('longform.roadmap.intro')),
  para(t('longform.roadmap.intro2')),
  section(t('longform.roadmap.phaseA.heading'),list([
    t('longform.roadmap.phaseA.item1'),
    t('longform.roadmap.phaseA.item2'),
    t('longform.roadmap.phaseA.item3'),
    t('longform.roadmap.phaseA.item4'),
    t('longform.roadmap.phaseA.item5')])),
  section(t('longform.roadmap.phaseB.heading'),list([
    t('longform.roadmap.phaseB.item1'),
    t('longform.roadmap.phaseB.item2'),
    t('longform.roadmap.phaseB.item3'),
    t('longform.roadmap.phaseB.item4'),
    t('longform.roadmap.phaseB.item5')])),
  section(t('longform.roadmap.phaseC.heading'),list([
    t('longform.roadmap.phaseC.item1'),
    t('longform.roadmap.phaseC.item2'),
    t('longform.roadmap.phaseC.item3'),
    t('longform.roadmap.phaseC.item4')])),
  section(t('longform.roadmap.phaseD.heading'),list([
    t('longform.roadmap.phaseD.item1'),
    t('longform.roadmap.phaseD.item2'),
    t('longform.roadmap.phaseD.item3'),
    t('longform.roadmap.phaseD.item4')])),
  section(t('longform.roadmap.phaseE.heading'),list([
    t('longform.roadmap.phaseE.item1'),
    t('longform.roadmap.phaseE.item2'),
    t('longform.roadmap.phaseE.item3'),
    t('longform.roadmap.phaseE.item4')])),
  section(t('longform.roadmap.phaseF.heading'),list([
    t('longform.roadmap.phaseF.item1'),
    t('longform.roadmap.phaseF.item2'),
    t('longform.roadmap.phaseF.item3')])),
  section(t('longform.roadmap.phaseG.heading'),list([
    t('longform.roadmap.phaseG.item1'),
    t('longform.roadmap.phaseG.item2'),
    t('longform.roadmap.phaseG.item3')])),
  section(t('longform.roadmap.phaseH.heading'),list([
    t('longform.roadmap.phaseH.item1'),
    t('longform.roadmap.phaseH.item2'),
    t('longform.roadmap.phaseH.item3')])),
  section(t('longform.roadmap.explicitlyNotPlanned.heading'),list([
    t('longform.roadmap.explicitlyNotPlanned.item1'),
    t('longform.roadmap.explicitlyNotPlanned.item2'),
    t('longform.roadmap.explicitlyNotPlanned.item3')])),
  para(t('longform.roadmap.outro'))]);
