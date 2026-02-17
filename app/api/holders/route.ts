import { NextRequest, NextResponse } from 'next/server';

const KATANASCAN_BASE_URL = 'https://katanascan.com/token/generic-tokenholders2';
const STATIC_SUPPLY = '52175000000000000000000';
const HOLDERS_PER_PAGE = 50;

interface Holder {
  rank: number;
  address: string;
  nameTag: string;
  quantity: string;
  quantityRaw: string;
  percentage: string;
}

interface TokenHoldersResponse {
  holders: Holder[];
  totalHolders: number;
  totalPages: number;
  currentPage: number;
  hasMore: boolean;
}

function isValidEthereumAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

function parseHoldersFromHTML(html: string, page: number): { holders: Holder[]; totalHolders: number } {
  const holders: Holder[] = [];

  const totalMatch = html.match(/A total of (\d+) token holders/i);
  const totalHolders = totalMatch ? parseInt(totalMatch[1], 10) : 0;

  // The data is in a string literal: const quickExportTokenHolerData = '[[...]]';
  // We need to extract the content between the quotes
  const dataMatch = html.match(/const quickExportTokenHolerData\s*=\s*'(\[.*?\])'/s);

  if (!dataMatch) {
    return { holders: [], totalHolders };
  }

  try {
    const rawData = JSON.parse(dataMatch[1]);

    rawData.forEach((item: (string | null)[], index: number) => {
      const rank = (page - 1) * HOLDERS_PER_PAGE + index + 1;
      const address = item[1] as string;
      const nameTag = (item[2] as string) || '';
      const quantity = item[3] as string;
      const percentage = item[4] as string;

      const quantityRaw = quantity.replace(/,/g, '');

      holders.push({
        rank,
        address,
        nameTag,
        quantity,
        quantityRaw,
        percentage,
      });
    });
  } catch (error) {
    console.error('Error parsing holders data:', error);
    return { holders: [], totalHolders };
  }

  return { holders, totalHolders };
}

export async function GET(request: NextRequest): Promise<NextResponse<TokenHoldersResponse | { error: string }>> {
  try {
    const { searchParams } = new URL(request.url);

    const address = searchParams.get('address');
    const pageParam = searchParams.get('page');

    if (!address) {
      return NextResponse.json(
        { error: 'Missing required parameter: address' },
        { status: 400 }
      );
    }

    if (!isValidEthereumAddress(address)) {
      return NextResponse.json(
        { error: 'Invalid Ethereum address format' },
        { status: 400 }
      );
    }

    const page = pageParam ? parseInt(pageParam, 10) : 1;

    if (isNaN(page) || page < 1) {
      return NextResponse.json(
        { error: 'Invalid page number. Must be a positive integer.' },
        { status: 400 }
      );
    }

    const url = `${KATANASCAN_BASE_URL}?a=${address}&sid=&m=light&s=${STATIC_SUPPLY}&p=${page}`;

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      },
    });

    if (!response.ok) {
      console.error(`KatanaScan responded with status: ${response.status}`);
      return NextResponse.json(
        { error: 'Failed to fetch token holders from KatanaScan' },
        { status: 502 }
      );
    }

    const html = await response.text();

    if (!html.includes('token holders') || html.includes('No results found')) {
      return NextResponse.json(
        { error: 'Token not found or no holders available' },
        { status: 404 }
      );
    }

    const { holders, totalHolders } = parseHoldersFromHTML(html, page);

    if (totalHolders === 0) {
      return NextResponse.json(
        { error: 'No holders found for this token' },
        { status: 404 }
      );
    }

    const totalPages = Math.ceil(totalHolders / HOLDERS_PER_PAGE);
    const hasMore = page < totalPages;

    const result: TokenHoldersResponse = {
      holders,
      totalHolders,
      totalPages,
      currentPage: page,
      hasMore,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error in token holders API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
