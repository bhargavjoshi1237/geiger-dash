// Where an organization is based; stored in organizations.country.
export const DEPLOYMENT_LOCATIONS = [
  { value: 'us-east-1', label: 'US East (N. Virginia)', flag: '🇺🇸' },
  { value: 'us-east-2', label: 'US East (Ohio)', flag: '🇺🇸' },
  { value: 'us-west-1', label: 'US West (N. California)', flag: '🇺🇸' },
  { value: 'us-west-2', label: 'US West (Oregon)', flag: '🇺🇸' },
  { value: 'ca-central-1', label: 'Canada (Central)', flag: '🇨🇦' },
  { value: 'eu-west-1', label: 'Europe (Ireland)', flag: '🇮🇪' },
  { value: 'eu-west-2', label: 'Europe (London)', flag: '🇬🇧' },
  { value: 'eu-west-3', label: 'Europe (Paris)', flag: '🇫🇷' },
  { value: 'eu-central-1', label: 'Europe (Frankfurt)', flag: '🇩🇪' },
  { value: 'eu-north-1', label: 'Europe (Stockholm)', flag: '🇸🇪' },
  { value: 'ap-south-1', label: 'Asia Pacific (Mumbai)', flag: '🇮🇳' },
  { value: 'ap-southeast-1', label: 'Asia Pacific (Singapore)', flag: '🇸🇬' },
  { value: 'ap-southeast-2', label: 'Asia Pacific (Sydney)', flag: '🇦🇺' },
  { value: 'ap-northeast-1', label: 'Asia Pacific (Tokyo)', flag: '🇯🇵' },
  { value: 'ap-northeast-2', label: 'Asia Pacific (Seoul)', flag: '🇰🇷' },
  { value: 'sa-east-1', label: 'South America (Sao Paulo)', flag: '🇧🇷' },
  { value: 'me-south-1', label: 'Middle East (Bahrain)', flag: '🇧🇭' },
  { value: 'af-south-1', label: 'Africa (Cape Town)', flag: '🇿🇦' },
]

export function getDeploymentLocation(value) {
  return DEPLOYMENT_LOCATIONS.find((location) => location.value === value)
}
