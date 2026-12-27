import { PageHeader } from '../../components/layout/PageHeader';
import { Card } from '../../components/ui/Card';
import { COMMUNITY } from '../../content/parish';

export function CommunityPage() {
  return (
    <div className="main">
      <PageHeader
        title="Nasza Wspólnota"
        description="Szafarze Nadzwyczajni Komunii Świętej parafii bł. Karoliny"
      />
      <div className="columns">
        <Card title="O nas">
          <div className="prose">
            <p>{COMMUNITY.lead}</p>
            {COMMUNITY.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </Card>
        <div className="columns__side">
          <Card title="Spotkania">
            <div>
              <strong>{COMMUNITY.meetingTime}</strong>
              <p>{COMMUNITY.meetingPlace}</p>
            </div>
          </Card>
          <Card title="Prowadzą nas">
            <dl className="definition-rows">
              <div>
                <dt>Opiekun</dt>
                <dd>{COMMUNITY.chaplain}</dd>
              </div>
              <div>
                <dt>Lider</dt>
                <dd>{COMMUNITY.leader}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
