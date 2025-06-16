import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Autocomplete,
  Chip,
  Grid,
  Button,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Tooltip,
  Tabs,
  Tab
} from '@mui/material';
import {
  Search,
  TrendingUp,
  TrendingDown,
  Add,
  Info,
  Warning
} from '@mui/icons-material';

interface AssetSelectorProps {
  onAssetSelect: (asset: AssetInfo) => void;
  selectedAssetType?: AssetType;
  onAssetTypeChange?: (assetType: AssetType) => void;
}

interface AssetInfo {
  id: string;
  symbol: string;
  asset_type: AssetType;
  name?: string;
  exchange?: string;
  last_price?: number;
  change?: number;
  change_percent?: number;
  volume?: number;
  tradable: boolean;
  // Asset-specific fields
  sector?: string;
  industry?: string;
  underlying_symbol?: string;
  option_type?: string;
  strike_price?: number;
  expiration_date?: string;
  base_asset?: string;
  quote_asset?: string;
}

export enum AssetType {
  STOCK = 'stock',
  OPTION = 'option',
  CRYPTO = 'crypto'
}

interface TabPanelProps {
  children?: React.ReactNode;
  index: number;
  value: number;
}

function TabPanel(props: TabPanelProps) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`asset-tabpanel-${index}`}
      aria-labelledby={`asset-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

const AssetSelector: React.FC<AssetSelectorProps> = ({
  onAssetSelect,
  selectedAssetType = AssetType.STOCK,
  onAssetTypeChange
}) => {
  const [activeTab, setActiveTab] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<AssetInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Stock-specific filters
  const [selectedExchange, setSelectedExchange] = useState('');
  const [selectedSector, setSelectedSector] = useState('');
  
  // Option-specific filters
  const [underlyingSymbol, setUnderlyingSymbol] = useState('');
  const [optionType, setOptionType] = useState('');
  const [expirationDate, setExpirationDate] = useState('');
  
  // Crypto-specific filters
  const [baseAsset, setBaseAsset] = useState('');
  const [quoteAsset, setQuoteAsset] = useState('USD');

  const assetTypes = [
    { value: AssetType.STOCK, label: 'Stocks', icon: '📈' },
    { value: AssetType.OPTION, label: 'Options', icon: '📊' },
    { value: AssetType.CRYPTO, label: 'Crypto', icon: '₿' }
  ];

  const exchanges = ['NASDAQ', 'NYSE', 'ARCA', 'BATS'];
  const sectors = ['Technology', 'Healthcare', 'Financial', 'Energy', 'Consumer', 'Industrial'];

  useEffect(() => {
    // Map tab index to asset type
    const assetTypeMap = [AssetType.STOCK, AssetType.OPTION, AssetType.CRYPTO];
    const newAssetType = assetTypeMap[activeTab];
    if (onAssetTypeChange && newAssetType !== selectedAssetType) {
      onAssetTypeChange(newAssetType);
    }
  }, [activeTab, selectedAssetType, onAssetTypeChange]);

  useEffect(() => {
    if (searchQuery.length >= 2) {
      searchAssets();
    } else {
      setSearchResults([]);
    }
  }, [searchQuery, selectedExchange, selectedSector, activeTab]);

  const searchAssets = async () => {
    setLoading(true);
    setError(null);

    try {
      const assetTypeMap = [AssetType.STOCK, AssetType.OPTION, AssetType.CRYPTO];
      const currentAssetType = assetTypeMap[activeTab];
      
      let endpoint = '';
      let params = new URLSearchParams();

      switch (currentAssetType) {
        case AssetType.STOCK:
          endpoint = '/api/v1/multi-asset/stocks/search';
          params.append('query', searchQuery);
          if (selectedExchange) params.append('exchanges', selectedExchange);
          if (selectedSector) params.append('sectors', selectedSector);
          break;

        case AssetType.OPTION:
          if (!underlyingSymbol) {
            setError('Please enter an underlying symbol for options');
            setLoading(false);
            return;
          }
          endpoint = '/api/v1/multi-asset/options/chain';
          params.append('underlying_symbol', underlyingSymbol);
          if (optionType) params.append('option_type', optionType);
          if (expirationDate) params.append('expiration_date', expirationDate);
          break;

        case AssetType.CRYPTO:
          endpoint = '/api/v1/multi-asset/crypto/pairs';
          if (baseAsset) params.append('base_asset', baseAsset);
          if (quoteAsset) params.append('quote_asset', quoteAsset);
          break;
      }

      const response = await fetch(`${endpoint}?${params}`);
      
      if (response.ok) {
        const data = await response.json();
        setSearchResults(data);
      } else {
        // Mock data for demo
        setSearchResults(getMockData(currentAssetType));
      }
    } catch (err) {
      setError('Failed to search assets');
      console.error(err);
      // Use mock data on error
      const assetTypeMap = [AssetType.STOCK, AssetType.OPTION, AssetType.CRYPTO];
      setSearchResults(getMockData(assetTypeMap[activeTab]));
    } finally {
      setLoading(false);
    }
  };

  const getMockData = (assetType: AssetType): AssetInfo[] => {
    switch (assetType) {
      case AssetType.STOCK:
        return [
          {
            id: '1',
            symbol: 'AAPL',
            asset_type: AssetType.STOCK,
            name: 'Apple Inc.',
            exchange: 'NASDAQ',
            last_price: 150.25,
            change: 1.25,
            change_percent: 0.84,
            volume: 45678920,
            tradable: true,
            sector: 'Technology',
            industry: 'Consumer Electronics'
          },
          {
            id: '2',
            symbol: 'MSFT',
            asset_type: AssetType.STOCK,
            name: 'Microsoft Corporation',
            exchange: 'NASDAQ',
            last_price: 305.50,
            change: -2.15,
            change_percent: -0.70,
            volume: 23456780,
            tradable: true,
            sector: 'Technology',
            industry: 'Software'
          }
        ];

      case AssetType.OPTION:
        return [
          {
            id: '3',
            symbol: 'AAPL240315C00150000',
            asset_type: AssetType.OPTION,
            name: 'AAPL Mar 15 2024 $150 Call',
            underlying_symbol: 'AAPL',
            option_type: 'call',
            strike_price: 150,
            expiration_date: '2024-03-15',
            last_price: 3.25,
            change: 0.15,
            change_percent: 4.84,
            tradable: true
          },
          {
            id: '4',
            symbol: 'AAPL240315P00150000',
            asset_type: AssetType.OPTION,
            name: 'AAPL Mar 15 2024 $150 Put',
            underlying_symbol: 'AAPL',
            option_type: 'put',
            strike_price: 150,
            expiration_date: '2024-03-15',
            last_price: 2.75,
            change: -0.25,
            change_percent: -8.33,
            tradable: true
          }
        ];

      case AssetType.CRYPTO:
        return [
          {
            id: '5',
            symbol: 'BTCUSD',
            asset_type: AssetType.CRYPTO,
            name: 'Bitcoin',
            base_asset: 'BTC',
            quote_asset: 'USD',
            last_price: 43250.50,
            change: 825.25,
            change_percent: 1.95,
            volume: 12345.67,
            tradable: true
          },
          {
            id: '6',
            symbol: 'ETHUSD',
            asset_type: AssetType.CRYPTO,
            name: 'Ethereum',
            base_asset: 'ETH',
            quote_asset: 'USD',
            last_price: 2650.75,
            change: -45.50,
            change_percent: -1.69,
            volume: 23456.78,
            tradable: true
          }
        ];

      default:
        return [];
    }
  };

  const handleAssetSelect = (asset: AssetInfo) => {
    onAssetSelect(asset);
  };

  const formatPrice = (price?: number) => {
    if (!price) return '-';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    }).format(price);
  };

  const formatVolume = (volume?: number) => {
    if (!volume) return '-';
    if (volume >= 1000000) {
      return `${(volume / 1000000).toFixed(1)}M`;
    } else if (volume >= 1000) {
      return `${(volume / 1000).toFixed(1)}K`;
    }
    return volume.toLocaleString();
  };

  const renderStockSearch = () => (
    <Box>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} md={6}>
          <TextField
            fullWidth
            label="Search Stocks"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Enter symbol or company name"
            InputProps={{
              startAdornment: <Search sx={{ mr: 1, color: 'text.secondary' }} />
            }}
          />
        </Grid>
        <Grid item xs={12} md={3}>
          <FormControl fullWidth>
            <InputLabel>Exchange</InputLabel>
            <Select
              value={selectedExchange}
              label="Exchange"
              onChange={(e) => setSelectedExchange(e.target.value)}
            >
              <MenuItem value="">All Exchanges</MenuItem>
              {exchanges.map((exchange) => (
                <MenuItem key={exchange} value={exchange}>{exchange}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} md={3}>
          <FormControl fullWidth>
            <InputLabel>Sector</InputLabel>
            <Select
              value={selectedSector}
              label="Sector"
              onChange={(e) => setSelectedSector(e.target.value)}
            >
              <MenuItem value="">All Sectors</MenuItem>
              {sectors.map((sector) => (
                <MenuItem key={sector} value={sector}>{sector}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Grid>
      </Grid>
    </Box>
  );

  const renderOptionSearch = () => (
    <Box>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <TextField
            fullWidth
            label="Underlying Symbol"
            value={underlyingSymbol}
            onChange={(e) => setUnderlyingSymbol(e.target.value.toUpperCase())}
            placeholder="AAPL"
          />
        </Grid>
        <Grid item xs={12} md={3}>
          <FormControl fullWidth>
            <InputLabel>Option Type</InputLabel>
            <Select
              value={optionType}
              label="Option Type"
              onChange={(e) => setOptionType(e.target.value)}
            >
              <MenuItem value="">All Types</MenuItem>
              <MenuItem value="call">Calls</MenuItem>
              <MenuItem value="put">Puts</MenuItem>
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} md={3}>
          <TextField
            fullWidth
            label="Expiration Date"
            type="date"
            value={expirationDate}
            onChange={(e) => setExpirationDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
          />
        </Grid>
        <Grid item xs={12} md={2}>
          <Button
            fullWidth
            variant="contained"
            onClick={searchAssets}
            disabled={!underlyingSymbol || loading}
            sx={{ height: 56 }}
          >
            Search
          </Button>
        </Grid>
      </Grid>
    </Box>
  );

  const renderCryptoSearch = () => (
    <Box>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <TextField
            fullWidth
            label="Base Asset"
            value={baseAsset}
            onChange={(e) => setBaseAsset(e.target.value.toUpperCase())}
            placeholder="BTC, ETH, ADA..."
          />
        </Grid>
        <Grid item xs={12} md={3}>
          <FormControl fullWidth>
            <InputLabel>Quote Asset</InputLabel>
            <Select
              value={quoteAsset}
              label="Quote Asset"
              onChange={(e) => setQuoteAsset(e.target.value)}
            >
              <MenuItem value="USD">USD</MenuItem>
              <MenuItem value="EUR">EUR</MenuItem>
              <MenuItem value="BTC">BTC</MenuItem>
              <MenuItem value="ETH">ETH</MenuItem>
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} md={3}>
          <Button
            variant="outlined"
            onClick={() => {
              setBaseAsset('');
              setSearchQuery('popular');
            }}
            sx={{ height: 56, width: '100%' }}
          >
            Popular Pairs
          </Button>
        </Grid>
        <Grid item xs={12} md={2}>
          <Button
            fullWidth
            variant="contained"
            onClick={searchAssets}
            disabled={loading}
            sx={{ height: 56 }}
          >
            Search
          </Button>
        </Grid>
      </Grid>
    </Box>
  );

  const renderSearchResults = () => {
    if (loading) {
      return (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography>Searching assets...</Typography>
        </Box>
      );
    }

    if (error) {
      return (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      );
    }

    if (searchResults.length === 0) {
      return (
        <Box sx={{ textAlign: 'center', py: 4 }}>
          <Typography color="text.secondary">
            {searchQuery ? 'No assets found' : 'Enter search criteria to find assets'}
          </Typography>
        </Box>
      );
    }

    return (
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Symbol</TableCell>
              <TableCell>Name</TableCell>
              <TableCell align="right">Price</TableCell>
              <TableCell align="right">Change</TableCell>
              <TableCell align="right">Volume</TableCell>
              <TableCell>Details</TableCell>
              <TableCell align="center">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {searchResults.map((asset) => (
              <TableRow key={asset.id} hover>
                <TableCell>
                  <Box>
                    <Typography variant="subtitle2" fontWeight="bold">
                      {asset.symbol}
                    </Typography>
                    {!asset.tradable && (
                      <Chip label="Not Tradable" color="error" size="small" />
                    )}
                  </Box>
                </TableCell>
                
                <TableCell>
                  <Typography variant="body2">
                    {asset.name || '-'}
                  </Typography>
                  {asset.exchange && (
                    <Typography variant="caption" color="text.secondary">
                      {asset.exchange}
                    </Typography>
                  )}
                </TableCell>
                
                <TableCell align="right">
                  <Typography variant="body2">
                    {formatPrice(asset.last_price)}
                  </Typography>
                </TableCell>
                
                <TableCell align="right">
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                    {asset.change && asset.change >= 0 ? (
                      <TrendingUp sx={{ fontSize: 16, color: 'success.main', mr: 0.5 }} />
                    ) : (
                      <TrendingDown sx={{ fontSize: 16, color: 'error.main', mr: 0.5 }} />
                    )}
                    <Typography
                      variant="body2"
                      color={asset.change && asset.change >= 0 ? 'success.main' : 'error.main'}
                    >
                      {asset.change ? `${asset.change >= 0 ? '+' : ''}${asset.change.toFixed(2)}` : '-'}
                    </Typography>
                  </Box>
                  {asset.change_percent && (
                    <Typography
                      variant="caption"
                      color={asset.change_percent >= 0 ? 'success.main' : 'error.main'}
                    >
                      ({asset.change_percent >= 0 ? '+' : ''}{asset.change_percent.toFixed(2)}%)
                    </Typography>
                  )}
                </TableCell>
                
                <TableCell align="right">
                  <Typography variant="body2">
                    {formatVolume(asset.volume)}
                  </Typography>
                </TableCell>
                
                <TableCell>
                  <Box>
                    {asset.sector && (
                      <Chip label={asset.sector} size="small" sx={{ mr: 0.5, mb: 0.5 }} />
                    )}
                    {asset.option_type && (
                      <Chip 
                        label={`${asset.option_type.toUpperCase()} $${asset.strike_price}`} 
                        size="small" 
                        color={asset.option_type === 'call' ? 'success' : 'error'}
                        sx={{ mr: 0.5, mb: 0.5 }}
                      />
                    )}
                    {asset.base_asset && asset.quote_asset && (
                      <Chip 
                        label={`${asset.base_asset}/${asset.quote_asset}`} 
                        size="small" 
                        color="info"
                        sx={{ mr: 0.5, mb: 0.5 }}
                      />
                    )}
                  </Box>
                </TableCell>
                
                <TableCell align="center">
                  <Tooltip title={asset.tradable ? 'Select asset for trading' : 'Asset not tradable'}>
                    <span>
                      <Button
                        variant="contained"
                        size="small"
                        onClick={() => handleAssetSelect(asset)}
                        disabled={!asset.tradable}
                        startIcon={<Add />}
                      >
                        Select
                      </Button>
                    </span>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  };

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Asset Selection
        </Typography>
        
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
          <Tabs value={activeTab} onChange={(e, newValue) => setActiveTab(newValue)}>
            {assetTypes.map((type, index) => (
              <Tab
                key={type.value}
                label={
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <span style={{ marginRight: 8 }}>{type.icon}</span>
                    {type.label}
                  </Box>
                }
              />
            ))}
          </Tabs>
        </Box>

        <TabPanel value={activeTab} index={0}>
          {renderStockSearch()}
        </TabPanel>

        <TabPanel value={activeTab} index={1}>
          {renderOptionSearch()}
        </TabPanel>

        <TabPanel value={activeTab} index={2}>
          {renderCryptoSearch()}
        </TabPanel>

        {renderSearchResults()}
      </CardContent>
    </Card>
  );
};

export { AssetSelector };
export type { AssetInfo };