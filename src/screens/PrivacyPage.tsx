import PageContent from '../components/PageContent';
import PageLayout from '../components/PageLayout';
import { PrivacyCollection } from '@/content/privacy/PrivacyCollection';
import { PrivacyHosting } from '@/content/privacy/PrivacyHosting';
import { PrivacyInformation } from '@/content/privacy/PrivacyInformation';
import { PrivacyOverview } from '@/content/privacy/PrivacyOverview';

export default function PrivacyPage() {
  return (
    <PageLayout page="privacy">
      <PageContent id="privacy-document" labelledBy="privacy-title" title="Datenschutzerklärung">
        {PrivacyOverview}
        {PrivacyHosting}
        {PrivacyInformation}
        {PrivacyCollection}
      </PageContent>
    </PageLayout>
  );
}
